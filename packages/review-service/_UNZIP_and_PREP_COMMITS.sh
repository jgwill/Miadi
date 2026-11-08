
if [ "$(realpath .)" != "/a/src/Miadi-18/packages/review-service/app" ]; then
    cd /a/src/Miadi-18/packages/review-service/app                                                                                                                                       
fi
unzip -o miadi-review-service.zip && rm miadi-review-service.zip && git add . && \
	echo '* jgwill/Miadi#666' && \
	sleep 3 && \
	cx . 


