require('dotenv').config({ quiet: true });

const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { sequelize } = require('./models');
const { connectMongo } = require('./config/mongo');
const { createCorsOptions } = require('./config/cors');
const { assertJwtConfiguration } = require('./config/jwt');
const sprintsRouter = require('./routes/sprints');
const mongoSprintsRouter = require('./routes/mongoSprints');
const authRouter = require('./routes/auth');
const authController = require('./controllers/authController');
const { authenticate } = require('./middleware/auth');
const { attachSockets } = require('./socket');

const app = express();
const port = process.env.PORT || 3000;

app.use(helmet());
app.use(cors(createCorsOptions()));
app.use(express.json());
app.use('/auth', authRouter);
app.get('/health', (req, res) => {
  res.status(200).json({ ok: true });
});
app.get('/profile', authenticate, authController.profile);
app.use('/sprints', sprintsRouter);
app.use('/mongo/sprints', mongoSprintsRouter);
app.use((req, res, next) => {
  next({ status: 404, message: 'Not found' });
});

app.use((err, req, res, next) => {
  const status = err.status || 500;
  res.status(status).json({ error: err.message || 'Internal server error' });
});

async function start() {
  assertJwtConfiguration();
  await sequelize.authenticate();
  if (process.env.SKIP_MONGO === 'true' && process.env.NODE_ENV !== 'production') {
    console.warn('MongoDB connection skipped (SKIP_MONGO=true in non-production)');
  } else {
    await connectMongo();
  }

  const server = http.createServer(app);
  attachSockets(server);

  server.listen(port, () => {
    console.log('Server running...');
  });
  server.on('error', (err) => {
    console.error('Unable to start server:', err.message);
    process.exit(1);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Unable to connect to the database:', err.message);
    process.exit(1);
  });
}

module.exports = { app, start };
