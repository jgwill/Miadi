prompt="Survey the academic fields that are involved in less than 55 words per academic fields excluding their title (do not include Word count). Output template: '## Academics \n\n### <field title> \n<55 words or less description>\n\n### <field 2 title>\n<...>'  Please include two space at the end of each citations line for adequate markdown formatting"
ff=${f%.*}
fff=${ff%.*}
fa=$fff.academics.md
m=sonar
cat $f | llm -m $m "$prompt" | tee $fa && (echo "---" && echo "## $fa created")


