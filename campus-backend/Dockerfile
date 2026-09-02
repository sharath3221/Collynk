FROM node:20-alpine

# Create app directory
WORKDIR /usr/src/app

# Install app dependencies
# A wildcard is used to ensure both package.json AND package-lock.json are copied
COPY package*.json ./

RUN npm install --omit=dev

# Bundle app source
COPY . .

# Expose the port the app runs on (assumed to be 8080 or standard)
EXPOSE 8080

# Start the application
CMD [ "node", "index.js" ]
