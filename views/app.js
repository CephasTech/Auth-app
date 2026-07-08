const express = require('express');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { MongoClient, ServerApiVersion } = require('mongodb');

const envPath = path.join(__dirname, '..', 'config.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex === -1) continue;

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed
      .slice(separatorIndex + 1)
      .trim()
      .replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

const app = express();
const jwtSecret = process.env.JWT_SECRET || 'your_jwt_secret_here';
const mongoUri =
  process.env.ATLAS_URI ||
  process.env.MONGODB_URI ||
  'mongodb://127.0.0.1:27017';
const dbName = process.env.DB || 'user-login-system';

app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'hbs');
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

let client;
let db;
let connectionPromise;

const connectToDatabase = async () => {
  if (db) {
    return db;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = (async () => {
    try {
      client = new MongoClient(mongoUri, {
  tls: true,
  serverSelectionTimeoutMS: 5000,
});;
      await client.connect();
      db = client.db(dbName);
      console.log('Connected to MongoDB');
      return db;
    } catch (err) {
      client = null;
      db = null;
      console.error('MongoDB connection failed:', err.message);
      throw err;
    } finally {
      connectionPromise = null;
    }
  })();

  return connectionPromise;
};

const getUsersStore = async () => {
  const database = await connectToDatabase();
  if (!database) {
    throw new Error('Database unavailable');
  }

  return database.collection('users');
};

const sanitizeUser = user => ({
  id: user.id,
  name: user.name,
  email: user.email,
  createdAt: user.createdAt,
});

const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authorization token required' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const payload = jwt.verify(token, jwtSecret);
    const usersCollection = await getUsersStore();
    const user = await usersCollection.findOne({ id: payload.id });
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

app.get('/', (req, res) => {
  res.render('login');
});

app.post('/register', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || typeof name !== 'string') {
    return res
      .status(400)
      .json({ error: 'Name is required and must be a string' });
  }
  if (!email || typeof email !== 'string') {
    return res
      .status(400)
      .json({ error: 'Email is required and must be a string' });
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({
      error: 'Password is required and must be at least 6 characters',
    });
  }

  try {
    const usersCollection = await getUsersStore();
    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await usersCollection.findOne({
      email: normalizedEmail,
    });
    if (existingUser) {
      return res.status(409).json({ error: 'Email is already registered' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const createdAt = new Date().toISOString();
    const user = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      createdAt,
    };

    await usersCollection.insertOne(user);

    res.status(201).json({
      message: 'User registered successfully',
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error('Registration error:', err.message);
    res.status(500).json({
      error: err.message || 'Failed to register user',
    });
  }
});

app.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || typeof email !== 'string') {
    return res
      .status(400)
      .json({ error: 'Email is required and must be a string' });
  }
  if (!password || typeof password !== 'string') {
    return res
      .status(400)
      .json({ error: 'Password is required and must be a string' });
  }

  try {
    const usersCollection = await getUsersStore();
    const normalizedEmail = email.trim().toLowerCase();
    const user = await usersCollection.findOne({ email: normalizedEmail });
    if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign({ id: user.id, email: user.email }, jwtSecret, {
      expiresIn: '8h',
    });

    res.json({
      message: 'Login successful',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).json({ error: 'Failed to log in' });
  }
});

app.get('/me', authMiddleware, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

module.exports = app;
module.exports.connectToDatabase = connectToDatabase;
module.exports.dbName = dbName;


connectToDatabase()
  .then(() => console.log("MongoDB Connected"))
  .catch(err => console.error("MongoDB connection failed:", err.message));