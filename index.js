// Import app.js /src - updated ESM version 
import { createApp } from './src/app.js';

// ---------------------------------------------
// Environment variables, default port 8080
const PORT = Number(process.env.PORT) || 8080;
// Creates new instance of app
const app = createApp();

// Listens for incoming HTTP requests - starts server
app.listen(PORT, () => {
  // confirms server is running  
  console.log(`RESTful Routes API listening on port ${PORT}`);
});
