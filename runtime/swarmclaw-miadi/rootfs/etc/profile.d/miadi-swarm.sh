# An ssh login into the swarm starts from sshd's bare environment. This gives it the container's
# environment (env_file values, PATH, MIADI_*), read from PID 1, which runs as mia. The variables
# that describe the login itself are kept. Nothing is written to disk.
if [ -n "${SSH_CONNECTION:-}" ] && [ -r /proc/1/environ ]; then
  while IFS= read -r _miadi_kv; do
    case ${_miadi_kv%%=*} in
      HOME | USER | LOGNAME | SHELL | PWD | OLDPWD | SHLVL | TERM | MAIL | HOSTNAME | _ | SSH_*) ;;
      [A-Za-z_]*) export "$_miadi_kv" ;;
    esac
  done <<EOF
$(tr '\0' '\n' </proc/1/environ)
EOF
  unset _miadi_kv
fi
