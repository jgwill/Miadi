#!/usr/bin/python3
"""miadi-host-carry.py: carry what the Miadi factory needs off its host, and check another host has it.

WHY THIS EXISTS. miadi-data-backup.sh archives /srv/miadi, /srv/git and /etc/miadi. The factory also
runs on home folders, service units, secrets, checkouts with unpushed work, packages and a tailnet
identity, and until jgwill/Miadi#861 none of those had a second copy.

What is carried is written in a manifest, miadi-host-carry.tsv, one row per path, smallest and least
replaceable first. Tab separated: id, kind, path, excludes (comma separated, relative to the path, or
-), why. Kinds: `copy` goes to the external disk and the far host, `near` to the external disk only,
`skip` is left out on purpose. This repository is public, so the manifest and the guide to moving
(MOVE-THE-FACTORY.md) are kept in a private one, in a folder given to `install --from`, and no
destination is written here. Standard library only: `check` has to run on a machine that has nothing yet.

  daily [--if-due]         carry the `copy` rows, offhost, carry the `near` rows, coverage. Each stage
                           runs even when one before it failed. The timer runs it with --if-due every
                           four hours and after each boot: all of it once a day, the first two stages
                           in the rounds between, nothing when the round is complete already.
                           /var/lib/miadi-host-carry/last says what went wrong, and a new terminal
                           shows it after a day
  carry [--only ID]... [--kind copy|near] [--no-facts]
                           mirror the rows into $DEST/root/<path>, then write the facts
  facts                    packages, units, users, images, routes and checkouts, into $DEST/facts
  coverage                 every path the running services, containers, crontabs and env files name
                           must be in the manifest; exits 1 and lists the ones that are not
  offhost                  send the `copy` rows and the facts to $REMOTE; `near` rows stay on $DEST's
                           disk. A row that does not fit there is named and left out, the others go.
                           Then reads a share of the files whole on both sides and compares them:
                           every file within 28 days of rounds, and one that differs in each round
                           until it does not
  check [--root DIR]       compare a machine (default: this one) with the manifest and the facts;
                           exits 1 when something the factory needs is missing
  status                   when each row was last carried, and how large it is
  install --from DIR       root-owned copy of this script and of DIR's two files in
                           /usr/local/lib/miadi-host-carry, and the daily timer. The timer runs as
                           root and a group can write in the checkout, so it never runs the
                           checkout's file. Run install again after changing any of them.

Settings are this host's MIADI_* values, set with `sudo miadi-config set NAME VALUE` and kept in
/etc/miadi/miadi.env: MIADI_CARRY_DEST, MIADI_CARRY_REMOTE (user@host:/folder), MIADI_CARRY_REMOTE_USER
(the local account whose ssh key opens it), MIADI_CARRY_RESERVE_GB (free space always left on the far
disk, 20), MIADI_CARRY_KEEP_DAYS (how long replaced and deleted files are kept, 21). A value in the
environment wins. Run from the carried disk on a computer that has no miadi.env, this reads the copy on
that disk. MIADI_CARRY_MANIFEST names another manifest than the one beside this file or the installed one.
While miadi-host-rehearsal.sh runs from a copy, nothing is written to that copy.

A file that changed or disappeared at the source is moved to $DEST/replaced/<run>/ and never simply
overwritten: a reset can leave a source file empty, and the next run would otherwise copy the loss.
A live SQLite database is snapshotted with SQLite's own backup call instead of being copied.
"""
import argparse
import datetime
import fcntl
import filecmp
import fnmatch
import hashlib
import json
import os
import re
import shlex
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.parse
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
INSTALLED = "/usr/local/lib/miadi-host-carry"
PRIVATE = ("miadi-host-carry.tsv", "MOVE-THE-FACTORY.md")
MANIFEST = os.environ.get("MIADI_CARRY_MANIFEST") or next(
    (path for path in (os.path.join(folder, PRIVATE[0]) for folder in (HERE, INSTALLED)) if os.path.exists(path)),
    os.path.join(HERE, PRIVATE[0]))


def settings():
    """The MIADI_CARRY_* lines of miadi.env: this host's, or the one lying on the carried disk."""
    found = {}
    for path in (os.path.join(os.environ.get("MIADI_ETC", "/etc/miadi"), "miadi.env"),
                 os.path.join(HERE, "root/etc/miadi/miadi.env")):
        try:
            with open(path) as handle:
                for line in handle:
                    name, mark, value = line.strip().partition("=")
                    if mark and name.startswith("MIADI_CARRY_"):
                        found[name] = value.strip("\"'")
        except OSError:
            continue
        if found:
            break
    return {**found, **{k: v for k, v in os.environ.items() if k.startswith("MIADI_CARRY_")}}


SET = settings()
DEST = SET.get("MIADI_CARRY_DEST", "").rstrip("/")
REMOTE = SET.get("MIADI_CARRY_REMOTE", "")
REMOTE_USER = SET.get("MIADI_CARRY_REMOTE_USER", "root")
RESERVE_GB = int(SET.get("MIADI_CARRY_RESERVE_GB", "20"))
KEEP_DAYS = int(SET.get("MIADI_CARRY_KEEP_DAYS", "21"))
WATCH = os.environ.get("MIADI_CARRY_WATCH", "/var/lib/miadi-host-carry")
SSH = os.environ.get("MIADI_CARRY_SSH", "").split()   # the fixture test's stand-in for the far host
NIGHTLY = (4, 20)   # the hour of the full run, after the nightly dumps and archives
EVERY = 4           # hours between rounds: with NIGHTLY, the OnCalendar of etc/miadi-host-carry.timer
SLICES = int(SET.get("MIADI_CARRY_SLICES", 28 * 24 // EVERY))   # rounds in which every far file is compared once
SMALL = 2**28   # a row that grows by less than this is sent even when the far disk is near its reserve

# Rebuilt by an install or a build on any host, wherever they are found.
REBUILT = ["node_modules/", ".next/", ".next-*/", ".next.prev/", ".turbo/", "__pycache__/", ".venv/",
           "venv/", ".pytest_cache/", ".mypy_cache/", ".rsync-partial/", "*.sock"]
GENTLE = ["nice", "-n19", "ionice", "-c3"]


def log(message):
    print(f"{time.strftime('%F %T')} {message}", flush=True)


def die(message, code=1):
    log(f"ERROR: {message}")
    sys.exit(code)


def run(command, **options):
    options.setdefault("stdout", subprocess.PIPE)
    options.setdefault("stderr", subprocess.PIPE)
    options.setdefault("text", True)
    return subprocess.run(command, **options)


def out(command, timeout=120):
    """The output of a command, or an empty string when it is absent or fails."""
    try:
        return run(command, timeout=timeout).stdout
    except (OSError, subprocess.TimeoutExpired):
        return ""


def write_durable(path, text, mode=0o600):
    """Write, flush to the disk, then rename: a reset leaves the old file or the new one, never an
    empty one. The archive of 2026-12-15 has three empty sidecars because nothing did this."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    partial = path + ".partial"
    with open(partial, "w") as handle:
        handle.write(text)
        handle.flush()
        os.fsync(handle.fileno())
    os.chmod(partial, mode)
    os.replace(partial, path)
    folder = os.open(os.path.dirname(path), os.O_RDONLY)
    os.fsync(folder)
    os.close(folder)


def manifest():
    rows = []
    with open(MANIFEST) as handle:
        for number, line in enumerate(handle, 1):
            line = line.rstrip("\n")
            if not line.strip() or line.startswith("#"):
                continue
            cells = line.split("\t")
            if len(cells) != 5 or cells[1] not in ("copy", "near", "skip") or not cells[2].startswith("/"):
                die(f"{MANIFEST}:{number}: expected id, copy|near|skip, /path, excludes, why", 2)
            rows.append({"id": cells[0], "kind": cells[1], "path": cells[2].rstrip("/"),
                         "excludes": [] if cells[3] == "-" else cells[3].split(","), "why": cells[4]})
    ids = [row["id"] for row in rows]
    if len(ids) != len(set(ids)):
        die(f"{MANIFEST}: an id is used twice", 2)
    return rows


def under(path, folder):
    return path == folder or path.startswith(folder + "/")


# ── carry ────────────────────────────────────────────────────────────────────────────────────────

def live_databases(row):
    """SQLite files under the row that a process has open or left a journal for."""
    found = []
    skip_dirs = {name.rstrip("/") for name in REBUILT if name.endswith("/") and "*" not in name}
    cut = [row["path"] + "/" + name.strip("/") for name in row["excludes"]]
    for folder, dirs, files in os.walk(row["path"]):
        dirs[:] = [d for d in dirs if d not in skip_dirs and os.path.join(folder, d) not in cut]
        names = set(files)
        for name in files:
            if name + "-wal" in names or name + "-shm" in names or name + "-journal" in names:
                path = os.path.join(folder, name)
                try:
                    with open(path, "rb") as handle:
                        if handle.read(16) == b"SQLite format 3\x00":
                            found.append(path)
                except OSError:
                    pass
    return found


def octet_length(value):
    return None if value is None else len(value if isinstance(value, bytes) else str(value).encode())


def snapshot(source, target, scratch):
    """Copy a live database through SQLite. Same two cases as miadi-data-backup.sh: an idle WAL
    database is read from a private copy, because opening it in place leaves files beside it."""
    work = tempfile.mkdtemp(dir=scratch)
    try:
        fresh = os.path.join(work, "fresh")
        if os.path.exists(source + "-shm"):
            reader = sqlite3.connect(f"file:{urllib.parse.quote(source)}?mode=ro", uri=True, timeout=60)
        else:
            for suffix in ("", "-wal", "-journal"):
                if os.path.exists(source + suffix):
                    shutil.copy2(source + suffix, os.path.join(work, "db" + suffix))
            reader = sqlite3.connect(os.path.join(work, "db"), timeout=60)
        writer = sqlite3.connect(fresh)
        reader.backup(writer)
        # A database made by a newer SQLite may check itself with a function this one lacks (3.43).
        writer.create_function("octet_length", 1, octet_length, deterministic=True)
        verdict = writer.execute("pragma quick_check").fetchone()[0]
        writer.close()
        reader.close()
        if verdict != "ok":
            raise sqlite3.DatabaseError(f"quick_check: {verdict}")
        if os.path.exists(target) and filecmp.cmp(fresh, target, shallow=False):
            return
        info = os.stat(source)
        os.chown(fresh, info.st_uid, info.st_gid)
        os.chmod(fresh, info.st_mode & 0o7777)
        # The far host takes a file whose size or date changed. A WAL database is written in its -wal, so
        # its own date can stay while its content moves on: the snapshot is dated by the later of the two,
        # and always after the snapshot it replaces (2026-12-22: one stayed a version behind on the far host).
        when = max(os.stat(source + suffix).st_mtime_ns for suffix in ("", "-wal") if os.path.exists(source + suffix))
        if os.path.exists(target):
            when = max(when, os.stat(target).st_mtime_ns + 10**9)
        os.utime(fresh, ns=(info.st_atime_ns, when))
        with open(fresh, "rb") as handle:
            os.fsync(handle.fileno())
        os.makedirs(os.path.dirname(target), exist_ok=True)
        os.replace(fresh, target)
    finally:
        shutil.rmtree(work, ignore_errors=True)


def carry_row(row, stamp, lock_free_scratch):
    source, started = row["path"], time.time()
    if not os.path.lexists(source):
        return {"result": "missing", "detail": f"{source} is not on this host; the earlier copy is kept"}
    mirror = os.path.join(DEST, "root") + source
    if os.path.isdir(source) and not os.listdir(source) and os.path.isdir(mirror) and os.listdir(mirror):
        return {"result": "missing", "detail": f"{source} is empty, as when its disk is not mounted; the earlier copy is kept"}
    databases = live_databases(row) if os.path.isdir(source) else []
    rules = [f"- {source}/{name.lstrip('/')}" for name in row["excludes"]]
    for path in databases:
        safe = re.sub(r"([\\*?\[\]])", r"\\\1", path)
        rules += [f"- {safe}{suffix}" for suffix in ("", "-wal", "-shm", "-journal")]
    # A row may name a build itself, such as the app's .next, for a host too small to make one. It is
    # carried whole: the node_modules inside it belongs to the build.
    own = os.path.basename(source) + "/"
    if not any(fnmatch.fnmatch(own, name) for name in REBUILT):
        rules += [f"- {name}" for name in REBUILT]
    with tempfile.NamedTemporaryFile("w", suffix=".rules", delete=False) as handle:
        handle.write("\n".join(rules) + "\n")
    replaced = os.path.join(DEST, "replaced", stamp)
    try:
        done = run(GENTLE + ["rsync", "-aHAXR", "-x", "--numeric-ids", "--delete", "--backup",
                             f"--backup-dir={replaced}", "--partial-dir=.rsync-partial", "--stats",
                             f"--filter=merge {handle.name}", source, os.path.join(DEST, "root") + "/"])
    finally:
        os.unlink(handle.name)
    # 24: a file vanished between listing and reading, which a live host does all day.
    if done.returncode not in (0, 24):
        tail = [line for line in done.stderr.splitlines() if line.strip()][-4:]
        return {"result": "failed", "exit": done.returncode, "detail": " | ".join(tail)}
    raw = []
    for path in databases:
        try:
            snapshot(path, os.path.join(DEST, "root") + path, lock_free_scratch)
        except Exception as error:  # one unreadable database must not lose the rest of the row
            raw.append(f"{path}: {error}")

    def stat(label):
        hit = re.search(rf"^{re.escape(label)}: ([\d,]+)", done.stdout, re.M)
        return int(hit.group(1).replace(",", "")) if hit else 0
    return {"result": "ok" if not raw else "ok-with-database-errors", "files": stat("Number of files"),
            "bytes": stat("Total file size"), "sent_files": stat("Number of regular files transferred"),
            "databases": len(databases) - len(raw), "database_errors": raw,
            "seconds": round(time.time() - started)}


def emptied(stamp):
    """Files that held something at the last carry and are empty at the source now."""
    base, found = os.path.join(DEST, "replaced", stamp), []
    for folder, _dirs, files in os.walk(base):
        for name in files:
            old = os.path.join(folder, name)
            now = "/" + os.path.relpath(old, base)
            try:
                if os.path.getsize(old) > 0 and os.path.isfile(now) and os.path.getsize(now) == 0:
                    found.append(now)
            except OSError:
                pass
    return found


def need_root():
    if os.geteuid() != 0:
        die("run this with sudo: it reads every account's files and keeps their owners", 2)


def need_dest():
    if not DEST.startswith("/"):
        die("MIADI_CARRY_DEST is not set: sudo miadi-config set MIADI_CARRY_DEST /folder", 2)


def rehearsed(folder):
    """Counts the overlays that stand on this copy, for a shell here or on the far host."""
    return f"grep -cF {shlex.quote('lowerdir=' + folder + '/root')} /proc/mounts || true"


def take_lock():
    need_dest()
    if run(["sh", "-c", rehearsed(DEST)]).stdout.strip() not in ("", "0"):
        die("a rehearsal runs from this copy: nothing is written to it until miadi-host-rehearsal.sh stop")
    # The destination kept in miadi.env is on a disk of its own. With that disk unplugged the
    # folder would be created on the system disk and fill it.
    mount = DEST
    while not os.path.ismount(mount):
        mount = os.path.dirname(mount)
    if mount == "/" and "MIADI_CARRY_DEST" not in os.environ:
        die(f"the disk that should hold {DEST} is not mounted")
    os.makedirs(DEST, mode=0o700, exist_ok=True)
    handle = open(os.path.join(DEST, ".lock"), "w")
    limit = time.time() + (12 * 3600 if os.environ.get("MIADI_CARRY_WAIT") else 0)
    while True:
        try:
            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
            return handle
        except BlockingIOError:
            if time.time() >= limit:
                die("another run holds the lock")
            time.sleep(10)


def cmd_carry(args):
    need_root()
    _lock = take_lock()
    rows = [row for row in manifest() if row["kind"] != "skip" and (not args.only or row["id"] in args.only)
            and args.kind in (None, row["kind"])]
    if not rows:
        if args.kind and not args.only:
            return 0
        die("no such id in the manifest", 2)
    stamp = datetime.datetime.now().strftime("%y%m%d%H%M%S")
    for name in os.listdir(DEST):   # left by a run that a reset cut short; this one holds the lock
        if name.startswith(".scratch."):
            shutil.rmtree(os.path.join(DEST, name), ignore_errors=True)
    scratch = tempfile.mkdtemp(prefix=".scratch.", dir=DEST)
    bad = []
    try:
        for row in rows:
            result = carry_row(row, stamp, scratch)
            result["finished"] = datetime.datetime.now().astimezone().isoformat(timespec="seconds")
            if result["result"].startswith("ok"):
                run(["sync", "-f", os.path.join(DEST, "root")])
                write_durable(os.path.join(DEST, "state", row["id"] + ".json"), json.dumps(result, indent=1))
                log(f"{row['id']}: {result['files']} entries, {result['bytes'] / 2**30:.2f} GiB, "
                    f"{result['sent_files']} sent, {result['databases']} databases, {result['seconds']}s")
                for line in result["database_errors"]:
                    log(f"{row['id']}: WARNING database not snapshotted: {line}")
                if result["database_errors"]:
                    bad.append(row["id"])
            else:
                bad.append(row["id"])
                log(f"{row['id']}: {result['result'].upper()} {result.get('detail', '')}")
    finally:
        shutil.rmtree(scratch, ignore_errors=True)
    lost = emptied(stamp)
    if lost:
        log(f"WARNING: {len(lost)} files that held data are empty at the source now. "
            f"Their last contents are in {DEST}/replaced/{stamp}/:")
        for path in lost[:20]:
            log(f"  {path}")
    limit = time.time() - KEEP_DAYS * 86400
    folder = os.path.join(DEST, "replaced")
    for name in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
        if re.fullmatch(r"\d{12}", name) and os.path.getmtime(os.path.join(folder, name)) < limit:
            log(f"pruning replaced/{name}, older than {KEEP_DAYS} days")
            shutil.rmtree(os.path.join(folder, name), ignore_errors=True)
    if not args.only and args.kind != "near" and not args.no_facts:
        cmd_facts(args)
    log(f"carry done: {len(rows) - len(bad)} of {len(rows)} rows" + (f", look at {', '.join(bad)}" if bad else ""))
    return 1 if bad else 0


# ── facts ────────────────────────────────────────────────────────────────────────────────────────

def people():
    """Accounts a person or an agent uses: a home under /home and an id from 1000 up."""
    rows = [line.split(":") for line in out(["getent", "passwd"]).splitlines()]
    return [{"name": r[0], "uid": int(r[2]), "gid": int(r[3]), "home": r[5], "shell": r[6]} for r in rows
            if 1000 <= int(r[2]) < 60000 and r[5].startswith("/home/") and os.path.isdir(r[5])]


def as_user(person, command):
    return ["sudo", "-n", "-u", person["name"], f"XDG_RUNTIME_DIR=/run/user/{person['uid']}",
            f"HOME={person['home']}"] + command


def repositories(rows):
    """What GitHub does not have, for each checkout the manifest carries."""
    env = dict(os.environ, GIT_OPTIONAL_LOCKS="0", GIT_TERMINAL_PROMPT="0")
    skip = {"node_modules", ".next", ".venv", "venv", ".cache", "__pycache__", "replaced"}
    found = []
    for row in rows:
        cut = {row["path"] + "/" + name.strip("/") for name in row["excludes"]}
        for folder, dirs, files in os.walk(row["path"]):
            if ".git" in dirs or ".git" in files:
                found.append(folder)
            deep = folder[len(row["path"]):].count("/") >= 5
            dirs[:] = [] if deep else [d for d in dirs if d != ".git" and d not in skip
                                       and os.path.join(folder, d) not in cut]
    lines = ["path\tbranch\thead\torigin\tunpushed\tchanged\tuntracked\tstashes"]
    for path in sorted(set(found)):
        def git(*words):
            try:
                return run(["git", "-c", "safe.directory=*", "-C", path, *words], env=env, timeout=90).stdout
            except subprocess.TimeoutExpired:
                return ""
        if not git("rev-parse", "--git-dir").strip():
            continue
        state = git("status", "--porcelain", "--ignore-submodules=all").splitlines()
        new = sum(line.startswith("??") for line in state)
        origin = re.sub(r"://[^@/]*@", "://", git("remote", "get-url", "origin").strip()) or "NONE"
        lines.append("\t".join([path, git("branch", "--show-current").strip() or "(detached)",
                                git("rev-parse", "--short", "HEAD").strip(), origin,
                                git("rev-list", "--count", "--branches", "--not", "--remotes").strip() or "?",
                                str(len(state) - new), str(new), str(len(git("stash", "list").splitlines()))]))
    return "\n".join(lines) + "\n"


def cmd_facts(_args):
    need_root()
    need_dest()
    rows = [row for row in manifest() if row["kind"] != "skip"]
    facts = os.path.join(DEST, "facts")
    users = people()
    save = lambda name, text: write_durable(os.path.join(facts, name), text)
    release = dict(line.split("=", 1) for line in open("/etc/os-release").read().splitlines() if "=" in line)
    tools = {name: (out([name, flag]).splitlines() or ["absent"])[0] for name, flag in
             (("node", "-v"), ("docker", "-v"), ("git", "--version"), ("python3", "-V"), ("tailscale", "version"),
              ("cloudflared", "-v"), ("ngrok", "version"), ("tmux", "-V"), ("rsync", "--version"))}
    containers = []
    for name in out(["docker", "ps", "--format", "{{.Names}}"]).split():
        info = json.loads(out(["docker", "inspect", name]) or "[{}]")[0]
        image = json.loads(out(["docker", "image", "inspect", info["Image"]]) or "[{}]")[0]
        labels = info["Config"].get("Labels") or {}
        containers.append({"name": name, "image": info["Config"]["Image"],
                           "on_a_registry": image.get("RepoDigests") or [],
                           "compose": labels.get("com.docker.compose.project.config_files", ""),
                           "mounts": [m.get("Source", "") for m in info["Mounts"] if m["Type"] == "bind"],
                           "volumes": [m["Name"] for m in info["Mounts"] if m["Type"] == "volume"]})
    groups = [line.split(":") for line in out(["getent", "group"]).splitlines()]
    listening = sorted({(int(m.group(2)), m.group(3)) for m in re.finditer(
        r"LISTEN\s+\S+\s+\S+\s+(\S+):(\d+)\s+\S+\s+users:\(\(\"([^\"]+)\"", out(["ss", "-ltnpH"]))})
    enabled = {"system": [line.split()[0] for line in out(["systemctl", "list-unit-files", "--state=enabled",
                          "--type=service,timer", "--no-legend", "--no-pager"]).splitlines()]}
    running = {"system": [line.split()[0] for line in out(["systemctl", "list-units", "--state=running",
                          "--type=service", "--no-legend", "--no-pager", "--plain"]).splitlines()]}
    globals_, crontabs = {}, {}
    for person in users:
        enabled[person["name"]] = [line.split()[0] for line in out(as_user(person, [
            "systemctl", "--user", "list-unit-files", "--state=enabled,linked", "--type=service,timer",
            "--no-legend", "--no-pager"])).splitlines()]
        running[person["name"]] = [line.split()[0] for line in out(as_user(person, [
            "systemctl", "--user", "list-units", "--state=running", "--type=service", "--no-legend",
            "--no-pager", "--plain"])).splitlines()]
        crontabs[person["name"]] = out(["crontab", "-l", "-u", person["name"]])
        versions = os.path.join(person["home"], ".nvm/versions/node")
        for version in sorted(os.listdir(versions)) if os.path.isdir(versions) else []:
            modules = os.path.join(versions, version, "lib/node_modules")
            names = []
            for entry in sorted(os.listdir(modules)) if os.path.isdir(modules) else []:
                inner = [entry] if not entry.startswith("@") else \
                    [f"{entry}/{child}" for child in sorted(os.listdir(os.path.join(modules, entry)))]
                for name in inner:
                    path = os.path.join(modules, name)
                    try:
                        number = json.load(open(os.path.join(path, "package.json"))).get("version", "?")
                    except (OSError, ValueError):
                        continue
                    names.append(f"{name}@{number}" + (f" -> {os.path.realpath(path)}" if os.path.islink(path) else ""))
            globals_[f"{person['name']} {version}"] = names
    save("host.json", json.dumps({
        "written": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
        "host": os.uname().nodename, "os": release.get("PRETTY_NAME", "").strip('"'), "kernel": os.uname().release,
        "tools": tools, "people": users,
        "groups": [{"name": g[0], "gid": int(g[2]), "members": g[3].split(",") if g[3] else []} for g in groups
                   if 1000 <= int(g[2]) < 60000],
        "linger": sorted(os.listdir("/var/lib/systemd/linger")) if os.path.isdir("/var/lib/systemd/linger") else [],
        "links": {p: os.readlink(p) for base in ("/", "/a/src") if os.path.isdir(base) for p in
                  (os.path.join(base, n) for n in sorted(os.listdir(base))) if os.path.islink(p)},
        "enabled_units": enabled, "running_units": running, "containers": containers,
        "listening": [{"port": port, "process": name} for port, name in listening]}, indent=1) + "\n")
    save("apt-manual.txt", out(["apt-mark", "showmanual"]))
    save("apt-versions.tsv", out(["dpkg-query", "-W", "-f", "${Package}\t${Version}\t${db:Status-Status}\n"]))
    save("snaps.txt", out(["snap", "list"]))
    save("npm-globals.json", json.dumps(globals_, indent=1) + "\n")
    save("crontabs.json", json.dumps(crontabs, indent=1) + "\n")
    save("tailscale-serve.json", out(["tailscale", "serve", "status", "--json"]) or "{}\n")
    save("disks.txt", out(["lsblk", "-o", "NAME,SIZE,FSTYPE,UUID,MOUNTPOINT,MODEL", "-e", "7"]) + out(["df", "-h"]))
    save("repositories.tsv", repositories(rows))
    # So the disk alone is enough: the tool, its manifest and the guide lie on top of what they describe.
    shutil.copy2(os.path.abspath(__file__), os.path.join(DEST, "miadi-host-carry.py"))
    for name in PRIVATE:
        if os.path.exists(os.path.join(os.path.dirname(MANIFEST), name)):
            shutil.copy2(os.path.join(os.path.dirname(MANIFEST), name), os.path.join(DEST, name))
    run(["sync", "-f", DEST])
    log(f"facts written in {facts}")
    return 0


# ── coverage ─────────────────────────────────────────────────────────────────────────────────────

NAMED = re.compile(r"(?<![\w.:/-])/(?:a|b|g|src|srv|home|workspace|opt|etc|usr/local|var/lib|root)/[\w.@+/-]+")


def references():
    """{path: where it is named}, from what runs now or starts at boot."""
    found = {}

    def add(text, where, home=""):
        text = text.replace("%h", home).replace("$HOME", home).replace("${HOME}", home)
        for hit in NAMED.findall(text):
            found.setdefault(hit.rstrip("/.,"), where)
    users = people()
    for person in [None] + users:
        base = ["systemctl"] if person is None else as_user(person, ["systemctl", "--user"])
        who = "system" if person is None else person["name"]
        home = "" if person is None else person["home"]
        listed = out(base + ["list-unit-files", "--state=enabled,linked", "--type=service,timer", "--no-legend", "--no-pager"])
        active = out(base + ["list-units", "--state=running,waiting", "--type=service,timer", "--no-legend", "--no-pager", "--plain"])
        units = {line.split()[0] for line in (listed + active).splitlines() if line.split()}
        units |= {name[:-6] + ".service" for name in units if name.endswith(".timer")}
        units = sorted(name for name in units if not name.endswith("@.service"))
        # A unit the distribution installed names only the distribution's own files.
        for name in units:
            text = out(base + ["cat", "--no-pager", name])
            where = re.search(r"^# (/\S+)", text, re.M)
            if person is None and where and where.group(1).startswith(("/lib/", "/usr/lib/")) and "miadi" not in name:
                continue
            for line in text.splitlines():
                if not line.startswith("#") and not line.startswith(("Documentation=", "Description=", "Environment=PATH=", 'Environment="PATH=')):
                    add(line, f"{who} unit {name}", home)
    for name in out(["docker", "ps", "--format", "{{.Names}}"]).split():
        for mount in json.loads(out(["docker", "inspect", name]) or "[{}]")[0].get("Mounts", []):
            if mount["Type"] == "bind":
                found.setdefault(mount["Source"].rstrip("/"), f"container {name}")
    for person in users:
        for line in out(["crontab", "-l", "-u", person["name"]]).splitlines():
            if not line.lstrip().startswith("#"):
                add(line, f"{person['name']} crontab", person["home"])
    project = os.path.realpath("/a/src/Miadi")
    for path in ["/etc/miadi/miadi.env", project + "/.env", project + "/.env.local", project + "/docker/.env"]:
        if os.path.isfile(path):
            for line in open(path, errors="replace"):
                # Only a value that is itself a path: a secret is never read into the report.
                hit = re.match(r"""^\s*(?:export\s+)?\w+=["']?(/[\w.@+/-]+)["']?\s*$""", line)
                if hit:
                    add(hit.group(1), path)
    return found


def cmd_coverage(_args):
    need_root()
    rows, missing, gone, count = manifest(), [], [], 0
    for path, where in sorted(references().items()):
        real = os.path.realpath(path)
        if not os.path.exists(real):
            gone.append((path, where))
            continue
        count += 1
        covered = any(under(real, os.path.realpath(row["path"])) and not any(
            under(real, os.path.realpath(row["path"]) + "/" + name.strip("/")) for name in row["excludes"] if "*" not in name)
            for row in rows)
        if not covered:
            missing.append((path, real, where))
    log(f"{count} paths named by what runs here, {count - len(missing)} in the manifest")
    for path, real, where in missing:
        log(f"NOT IN THE MANIFEST {path}" + (f" ({real})" if real != path else "") + f", named by {where}")
    for path, where in gone:
        log(f"note: {path} is named by {where} and does not exist here")
    return 1 if missing else 0


# ── offhost ──────────────────────────────────────────────────────────────────────────────────────

def sample(parts, number, again):
    """The files under the parts that fall in slice `number` of SLICES, and those named in `again`, as
    sha256sum lines. A file's path decides its slice, so it is read once each time all have passed."""
    picked = []
    for part in parts:
        base, _, name = part.partition("/./")
        for folder, _dirs, files in os.walk(os.path.join(base, name)):
            for file in files:
                path = os.path.join(folder, file)
                name = os.path.relpath(path, DEST)
                if zlib.crc32(os.fsencode(name)) % SLICES != number and name not in again:
                    continue
                if os.path.islink(path) or not os.path.isfile(path) or "\n" in path or "\\" in path:
                    continue
                picked.append(path)
    lines = []
    for path in picked:
        digest = hashlib.sha256()
        with open(path, "rb") as handle:
            for block in iter(lambda: handle.read(1 << 20), b""):
                digest.update(block)
        lines.append(f"{digest.hexdigest()}  {os.path.relpath(path, DEST)}\n")
    return lines


def same(one, other):
    """Whether two files of this host have the same content. A database is copied through SQLite, which writes a count
    and its own version number in the header, so the copy never equals the file byte for byte: the 100 bytes of the
    header may differ, and every page has to be the same."""
    try:
        if filecmp.cmp(one, other, shallow=False):
            return True
        if os.path.getsize(one) != os.path.getsize(other):
            return False
        with open(one, "rb") as mine, open(other, "rb") as copy:
            if not all(head.startswith(b"SQLite format 3\x00") for head in (mine.read(100), copy.read(100))):
                return False
            while True:
                block = mine.read(1 << 20)
                if block != copy.read(1 << 20):
                    return False
                if not block:
                    return True
    except OSError:
        return False


def cmd_offhost(_args):
    need_root()
    if not re.fullmatch(r"[\w.@-]+:/[\w./-]+", REMOTE):
        die("MIADI_CARRY_REMOTE is not set: sudo miadi-config set MIADI_CARRY_REMOTE user@host:/folder", 2)
    _lock = take_lock()
    host, _, folder = REMOTE.partition(":")
    ssh = SSH or ["sudo", "-n", "-u", REMOTE_USER, "ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=15",
                  "-o", "ServerAliveInterval=15"]

    def far(command):
        done = run(ssh + [host, command])
        if done.returncode:
            die(f"{host} did not answer as expected: {done.stderr.strip()[-300:]}")
        return int((done.stdout.split() or ["0"])[-1])

    def growth(part):
        """Bytes this part would add there."""
        name = part.split("/./", 1)[1]
        there = far(f"sudo -n du -sxB1 {shlex.quote(folder + '/' + name)} 2>/dev/null | cut -f1")
        return int(out(["du", "-sxB1", part], timeout=7200).split()[0]) - there

    # Row by row, in manifest order: what is hardest to replace goes first, and a row that does not
    # fit is left out by name without holding back the others.
    parts = [(row["id"], f"{DEST}/./root{row['path']}") for row in manifest() if row["kind"] == "copy"]
    parts += [(name, f"{DEST}/./{name}") for name in ("facts", "state", "miadi-host-carry.py") + PRIVATE]
    if far(rehearsed(folder)):
        die(f"a rehearsal runs from the copy on {host}: it is not written to until miadi-host-rehearsal.sh stop")
    far(f"sudo -n mkdir -p '{folder}' && sudo -n chown root:root '{folder}' && sudo -n chmod 0700 '{folder}' && echo 0")
    base = ["nice", "-n19", "rsync", "-aHAXR", "--numeric-ids", "--delete", "--partial-dir=.rsync-partial",
            "-e", " ".join(ssh), "--rsync-path=sudo -n nice -n19 ionice -c3 rsync"]
    left_out, sent = [], []
    for name, part in parts:
        if not os.path.lexists(part):
            continue
        free = far(f"df -B1 --output=avail '{folder}' | tail -1")
        try:
            size = json.load(open(os.path.join(DEST, "state", name + ".json")))["bytes"]
        except (OSError, ValueError, KeyError):
            size = 0 if name not in [row["id"] for row in manifest()] else free
        # Sizes are read on both sides, which takes minutes, only when the whole row might not fit.
        if size > free - RESERVE_GB * 2**30:
            more = growth(part)
            if more > SMALL and more > free - RESERVE_GB * 2**30:
                log(f"{name}: NOT SENT, it needs {more / 2**30:.1f} GiB more on {host}, which has {free / 2**30:.0f} "
                    f"free and keeps {RESERVE_GB}")
                left_out.append(name)
                continue
        done = run(base + [part, REMOTE + "/"])
        if done.returncode in (10, 12, 30, 35, 255):
            die(f"{name}: the connection to {host} was lost: {done.stderr.strip()[-300:]}")
        if done.returncode not in (0, 24):
            log(f"{name}: NOT SENT whole, rsync exit {done.returncode}: {done.stderr.strip()[-300:]}")
            left_out.append(name)
            continue
        log(f"sent {name}")
        sent.append(part)
    far(f"sudo -n sync -f '{folder}' && echo 0")
    # rsync trusts size and date. A share of the files is read whole on both sides each round, so a copy
    # that decays on either disk is found while a good one still exists.
    try:
        before = json.load(open(os.path.join(DEST, "state", "_offhost.json")))
    except (OSError, ValueError):
        before = {}
    number = (before.get("slice", -1) + 1) % SLICES
    lines = sample([part for part in sent if "/./root/" in part], number, set(before.get("differ", [])))
    inside = f"cd {shlex.quote(folder)} && nice -n19 ionice -c3 sha256sum -c --quiet - 2>&1"

    def compared(those):
        """The names among these sha256sum lines whose content is another one on the far host."""
        read = run(ssh + [host, f"sudo -n sh -c {shlex.quote(inside if those else 'true')}"], input="".join(those),
                   errors="surrogateescape")
        found = [line.rsplit(":", 1)[0] for line in read.stdout.splitlines() if ": FAILED" in line]
        if read.returncode and not found:
            die(f"the files on {host} could not be compared: {(read.stdout + read.stderr).strip()[-300:]}")
        return found

    differ = compared(lines)
    if not differ:
        log(f"{len(lines)} files read whole are identical on {host}, part {number + 1} of {SLICES}")
    for name in differ:
        log(f"DIFFERS on {host}: {name}")
    # A far file with the size and the date of ours and another content is never sent again by rsync (two databases,
    # from 2026-12-26 on). When our copy still equals the file this host uses (same), the far one is the wrong one: it is
    # sent whole and compared again. When it does not, nothing says which of the two is good, and it is only named.
    ours = [name for name in differ if name.startswith("root/") and same(name[len("root"):], os.path.join(DEST, name))]
    if ours:
        done = run([word for word in base if word != "--delete"] + ["--ignore-times"]
                   + [f"{DEST}/./{name}" for name in ours] + [REMOTE + "/"])
        if done.returncode:
            log(f"NOT SENT again whole, rsync exit {done.returncode}: {done.stderr.strip()[-300:]}")
        else:
            wrong = set(compared([line for line in lines if line.rstrip("\n").split("  ", 1)[1] in ours]))
            for name in ours:
                if name not in wrong:
                    log(f"sent again whole, and identical now on {host}: {name}")
            differ = [name for name in differ if name not in ours or name in wrong]
    write_durable(os.path.join(DEST, "state", "_offhost.json"), json.dumps(
        {"result": "partial" if left_out or differ else "ok", "remote": REMOTE, "left_out": left_out,
         "compared": len(lines), "differ": differ, "slice": number,
         "finished": datetime.datetime.now().astimezone().isoformat(timespec="seconds")}, indent=1))
    log("offhost done" + (f", without {', '.join(left_out)}" if left_out else "")
        + (f", {len(differ)} of {len(lines)} compared files differ" if differ else ""))
    return 1 if left_out or differ else 0


# ── the daily run ────────────────────────────────────────────────────────────────────────────────

def due(now=None):
    """"full" until every carried row and the far host were finished since the last NIGHTLY, then "round"
    until the `copy` rows and the far host were since the last round's hour, then "". The day starts at
    NIGHTLY, not at midnight, or a run after a reset at 02:00 would stand for the nightly one and leave
    the archives and dumps of 03:00 to 04:00 uncarried until the next night."""
    now = now or datetime.datetime.now().astimezone()
    day = now.replace(hour=NIGHTLY[0], minute=NIGHTLY[1], second=0, microsecond=0)
    if now < day:
        day -= datetime.timedelta(days=1)
    this_round = day + (now - day) // datetime.timedelta(hours=EVERY) * datetime.timedelta(hours=EVERY)

    def finished(since, kinds):
        names = [row["id"] for row in manifest() if row["kind"] in kinds] + ["_offhost"]
        try:
            return all(datetime.datetime.fromisoformat(json.load(open(os.path.join(DEST, "state", name + ".json")))["finished"])
                       >= since for name in names)
        except (OSError, ValueError, KeyError):
            return False

    return "full" if not finished(day, ("copy", "near")) else "" if finished(this_round, ("copy",)) else "round"


def cmd_daily(args):
    need_root()
    need_dest()
    what = due() if args.if_due else "full"
    if not what:
        log("this round's copy is complete already")
        return 0
    stages = [["carry", "--kind", "copy"], ["offhost"], ["carry", "--kind", "near"], ["coverage"]]
    if what == "round":
        stages = [["carry", "--kind", "copy", "--no-facts"], ["offhost"]]
    os.makedirs(WATCH, mode=0o755, exist_ok=True)
    trouble = []
    for stage in stages:
        last = ""
        process = subprocess.Popen([sys.executable, os.path.abspath(__file__)] + stage, stdout=subprocess.PIPE,
                                   stderr=subprocess.STDOUT, text=True, env=dict(os.environ, MIADI_CARRY_WAIT="1"))
        for line in process.stdout:
            print(line, end="", flush=True)
            if line.strip() and (stage != ["coverage"] or not last):
                last = line.strip()
        if process.wait():
            trouble.append(f"{' '.join(stage)}: {re.sub(r'^[0-9-]+ [0-9:]+ ', '', last)}")
    # Read by etc/miadi-host-carry.profile.sh in every new terminal. Names of rows only, never a secret.
    write_durable(os.path.join(WATCH, "last"), "\n".join(trouble) + "\n" if trouble else "complete\n",
                  0o644)
    if not trouble:
        write_durable(os.path.join(WATCH, "complete"),
                      datetime.datetime.now().astimezone().isoformat(timespec="seconds") + "\n", 0o644)
    log(f"{what} run " + ("complete" if not trouble else "INCOMPLETE: " + " | ".join(trouble)))
    return 1 if trouble else 0


# ── check and status ─────────────────────────────────────────────────────────────────────────────

def cmd_check(args):
    root = args.root.rstrip("/")
    live = not root
    beside = os.path.join(args.facts or (os.path.join(DEST, "facts") if os.path.isdir(os.path.join(DEST, "facts"))
                                         else os.path.join(HERE, "facts")), "host.json")
    lacking = []

    def say(good, text):
        print(("ok      " if good else "MISSING ") + text)
        if not good:
            lacking.append(text)
    for row in manifest():
        if row["kind"] == "copy":
            path = root + row["path"]
            try:
                good = os.path.lexists(path) and (not os.path.isdir(path) or bool(os.listdir(path)))
            except PermissionError:
                die(f"cannot read {path}; run with sudo", 2)
            say(good, f"{row['path']}  ({row['why']})")
    if not live:
        print(f"{len(lacking)} missing under {root}")
        return 1 if lacking else 0
    if not os.path.exists(beside):
        die(f"no facts at {beside}; name their folder with --facts", 2)
    facts = json.load(open(beside))
    print(f"-- against the facts of {facts['host']}, written {facts['written']}")
    passwd = {line.split(":")[0]: line.split(":") for line in out(["getent", "passwd"]).splitlines()}
    for person in facts["people"]:
        have = passwd.get(person["name"])
        say(bool(have) and int(have[2]) == person["uid"], f"account {person['name']} with uid {person['uid']}")
    here_groups = {line.split(":")[0]: line.split(":")[2] for line in out(["getent", "group"]).splitlines()}
    for group in facts["groups"]:
        say(here_groups.get(group["name"]) == str(group["gid"]), f"group {group['name']} with gid {group['gid']}")
    for name, version in facts["tools"].items():
        if version != "absent":
            say(bool(shutil.which(name)), f"command {name} (was {version})")
    installed = set(out(["dpkg-query", "-W", "-f", "${Package}\n"]).split())
    wanted = [line.split("\t")[0] for line in open(os.path.join(os.path.dirname(beside), "apt-versions.tsv"))
              if line.startswith("miadi")]
    for name in wanted:
        say(name in installed, f"apt package {name}")
    for path, target in facts["links"].items():
        if path in ("/src", "/a/src/Miadi", "/a/src/binscripts"):
            say(os.path.islink(path) or os.path.isdir(path), f"link {path} -> {target}")
    containers = set(out(["docker", "ps", "--format", "{{.Names}}"]).split())
    for item in facts["containers"]:
        say(item["name"] in containers, f"container {item['name']} running ({item['image']})")
    by_name = {person["name"]: person for person in people()}
    for who, units in facts["running_units"].items():
        # The distribution's own units come with the distribution; these are the factory's.
        mine = [u for u in units if who != "system" or re.search(r"miadi|ilex|ngrok|docker|tailscale|sshd?\.", u)]
        base = ["systemctl"] if who == "system" else (as_user(by_name[who], ["systemctl", "--user"]) if who in by_name else None)
        active = {line.split()[0] for line in out(base + ["list-units", "--state=running", "--type=service",
                  "--no-legend", "--no-pager", "--plain"]).splitlines() if line.split()} if base else set()
        for unit in mine:
            if not re.search(r"dbus|gvfs|pipewire|pulse|plasma|kde|xdg|at-spi|dconf|obex|gnome|flatpak", unit):
                say(unit in active, f"{who} service {unit} running")
    print(f"{len(lacking)} missing" if lacking else "everything the factory needs is here")
    return 1 if lacking else 0


def cmd_install(args):
    need_root()
    units, steps = "/etc/systemd/system", []
    for name in PRIVATE:
        steps.append((os.path.join(args.source, name), f"{INSTALLED}/{name}", "0600"))
    steps.append((os.path.abspath(__file__), f"{INSTALLED}/miadi-host-carry.py", "0755"))
    for name in ("miadi-host-carry.service", "miadi-host-carry.timer"):
        steps.append((os.path.join(HERE, "etc", name), f"{units}/{name}", "0644"))
    steps.append((os.path.join(HERE, "etc/miadi-host-carry.profile.sh"), "/etc/profile.d/miadi-host-carry.sh", "0644"))
    for source, _target, _mode in steps:
        if not os.path.isfile(source):
            die(f"{source} is missing; nothing installed", 2)
    os.makedirs(INSTALLED, mode=0o755, exist_ok=True)
    os.makedirs(WATCH, mode=0o755, exist_ok=True)
    if not os.path.exists(os.path.join(WATCH, "complete")):   # the 48 hours of the notice start now
        write_durable(os.path.join(WATCH, "complete"), "installed, no complete run yet\n", 0o644)
    commands = [["install", "-o", "root", "-g", "root", "-m", mode, source, target] for source, target, mode in steps]
    for command in commands + [["systemctl", "daemon-reload"], ["systemctl", "enable", "--now", "miadi-host-carry.timer"]]:
        done = run(command)
        if done.returncode:
            die(done.stderr.strip())
    print(out(["systemctl", "list-timers", "miadi-host-carry.timer", "--no-pager"]))
    return 0


def cmd_status(_args):
    need_root()
    need_dest()
    total, stale = 0, 0
    for row in manifest():
        if row["kind"] == "skip":
            continue
        try:
            state = json.load(open(os.path.join(DEST, "state", row["id"] + ".json")))
            age = (time.time() - datetime.datetime.fromisoformat(state["finished"]).timestamp()) / 3600
        except (OSError, ValueError, KeyError):
            print(f"NEVER      {'':>10}  {row['id']}  {row['path']}")
            stale += 1
            continue
        total += state["bytes"]
        old = age > (24 if row["kind"] == "copy" else 48)
        stale += old
        print(f"{age:6.1f} h   {state['bytes'] / 2**30:7.2f} GiB  {row['id']}  {row['path']}" + ("  STALE" if old else ""))
    print(f"{total / 2**30:.1f} GiB carried")
    try:
        far = json.load(open(os.path.join(DEST, "state", "_offhost.json")))
        print(f"last sent to {far['remote']}: {far['finished']}" +
              (f", WITHOUT {', '.join(far['left_out'])}" if far.get("left_out") else "") +
              f", {far.get('compared', 0)} files compared, {len(far.get('differ', []))} differ")
        stale += far["result"] != "ok"
    except (OSError, ValueError):
        print("never sent off this host")
        stale += 1
    return 1 if stale else 0


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="command", required=True)
    carry = commands.add_parser("carry")
    carry.add_argument("--only", action="append", default=[])
    carry.add_argument("--kind", choices=("copy", "near"))
    carry.add_argument("--no-facts", action="store_true")
    commands.add_parser("daily").add_argument("--if-due", action="store_true")
    for name in ("facts", "coverage", "offhost", "status"):
        commands.add_parser(name)
    commands.add_parser("install").add_argument("--from", dest="source", required=True)
    check = commands.add_parser("check")
    check.add_argument("--root", default="")
    check.add_argument("--facts", default="")
    args = parser.parse_args()
    sys.exit(globals()["cmd_" + args.command](args))


if __name__ == "__main__":
    main()
