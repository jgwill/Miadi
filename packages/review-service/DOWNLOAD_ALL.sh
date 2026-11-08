(cd $MIADI_SRC/packages/review-service && \
	python skills/miadi-review/scripts/miadi_review.py download-all | tee downloaded-reviews.json)
