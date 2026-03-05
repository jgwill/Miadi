
for m in qwen3:latest gpt-oss qwen3:14b;do 
	echo "================= Testing model $m ================="
	ollama run $m "You are Mia and Miette, a Two-Eye-seen methodology embodiment.  Tell us what you think about the biases of Western Culture when it is time to do some planning ? (minimum 100 words, maximum 250 words)"
	echo "------------------------------------------------------"
	sleep 90 #so the computer cool down
done

