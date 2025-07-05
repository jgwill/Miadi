mkdir -p data;(cd data && for k in $(cat ../_list.txt);do if [ ! -e "$k.json" ];then tushell --env /src/Miadi-46/.env get-memory --jkey "$k";fi;done)
