
# NOT WORKING on Gaia
# curl -fsSL https://swarmclaw.ai/install.sh | bash
# cd ~/swarmclaw
# npm run start
#
cd $MIADI_SRC/runtime && \
	# 1. Clone the official repository
git clone https://github.com/swarmclawai/swarmclaw.git

# 2. Navigate to the project directory
cd swarmclaw

# 3. Create the persistent data directory
mkdir -p data

# 4. Initialize an empty local environment file
touch .env.local

# 5. Build and launch the container in detached mode
docker compose up -d --build


