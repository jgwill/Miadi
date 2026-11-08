
namespace=miadi
location=/src/Miadi
_BACKUP_ROOT=/g/AUCAS
_BACKUP_FAST_TMP=/usr/local/tmp
if [ ! -d $_BACKUP_FAST_TMP ]; then
	sudo mkdir -p -m 777 $_BACKUP_FAST_TMP
fi

_BACKUP_TAR_FILEBASENAME=$namespace.$USER.$HOSTNAME.$(tlid min).tar
_BACKUP_TAR_FILENAME=$_BACKUP_FAST_TMP/$_BACKUP_TAR_FILEBASENAME


cd $location && \
	sudo tar --exclude='node_modules' --exclude='.next*'  -cf $_BACKUP_TAR_FILENAME . && \
	echo -n "Created backup file: $_BACKUP_TAR_FILENAME, gzipping it now so whatever you wanted todo in $(pwd) can start hapenning ;)...it will end up compressed into $_BACKUP_ROOT" && \
	sudo gzip -f $_BACKUP_TAR_FILENAME && \
	sudo mv $_BACKUP_TAR_FILENAME.gz $_BACKUP_ROOT && sudo chown mia:bears $_BACKUP_ROOT/$_BACKUP_TAR_FILENAME.gz && \
	echo "...Done! Backup file moved from fast storage:" && echo " $_BACKUP_TAR_FILENAME.gz " && echo "  to: $_BACKUP_ROOT/$_BACKUP_TAR_FILEBASENAME.gz" || echo "Something went wrong during backup, check the output above for more info"

TPATH="$DROXUL_BACKUP_ROOT_GAIA"
echo "droxul upload $_BACKUP_ROOT/$_BACKUP_TAR_FILEBASENAME.gz to $TPATH"

