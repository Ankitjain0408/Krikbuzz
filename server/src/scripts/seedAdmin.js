import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { User } from '../models/User.js';

dotenv.config();

const seedAdmin = async () => {
  const name = process.env.ADMIN_NAME || 'Match Admin';
  const email = (process.env.ADMIN_EMAIL || 'admin@krikbuzz.live').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!password || password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be set in .env and be at least 8 characters');
  }

  await connectDatabase();

  const existing = await User.findOne({ email });
  const hashedPassword = await bcrypt.hash(password, 10);

  if (existing) {
    existing.name = name;
    existing.password = hashedPassword;
    existing.role = 'admin';
    existing.isBanned = false;
    await existing.save();
    console.log(`Updated existing admin user: ${email}`);
  } else {
    await User.create({
      name,
      email,
      password: hashedPassword,
      role: 'admin',
    });
    console.log(`Created initial admin user: ${email}`);
  }
};

seedAdmin()
  .catch((err) => {
    console.error('Admin seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
