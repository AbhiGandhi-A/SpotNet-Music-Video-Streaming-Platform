# SpotNet - Setup & Installation Guide

## Complete Step-by-Step Setup

### System Requirements

- Node.js 18.0.0 or higher
- npm 9.0.0 or higher (or yarn/pnpm)
- MongoDB 5.0 or higher
- 2GB RAM minimum
- 500MB disk space

### Step 1: Clone the Repository

```bash
git clone <your-repo-url>
cd spotnet
```

### Step 2: Install Dependencies

```bash
# Using npm
npm install

# Or using yarn
yarn install

# Or using pnpm
pnpm install
```

### Step 3: Configure Environment Variables

1. Copy the example environment file:
```bash
cp .env.example .env.local
```

2. Edit `.env.local` with your configuration:

```env
# MongoDB Setup
MONGODB_URI=mongodb://localhost:27017
MONGODB_DB=spotnet

# Session Configuration
SESSION_SECRET=generate-a-random-secret-key

# Email Configuration (Optional)
SENDER_EMAIL=your-email@gmail.com
SENDER_PASSWORD=your-app-password

# Media Configuration
MEDIA_ROOT=./media

# Socket.IO Configuration
NEXT_PUBLIC_SOCKET_URL=http://localhost:3000

# Environment
NODE_ENV=development
```

### Step 4: MongoDB Setup

#### Option A: Local MongoDB

1. Install MongoDB Community Edition from https://docs.mongodb.com/manual/installation/
2. Start MongoDB:
   ```bash
   # macOS (Homebrew)
   brew services start mongodb-community
   
   # Ubuntu/Debian
   sudo systemctl start mongod
   
   # Windows
   net start MongoDB
   ```

3. Verify MongoDB is running:
   ```bash
   mongosh
   ```

#### Option B: MongoDB Atlas (Cloud)

1. Go to https://www.mongodb.com/cloud/atlas
2. Create a free account
3. Create a new cluster
4. Get your connection string
5. Update `MONGODB_URI` in `.env.local`:
   ```env
   MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/?retryWrites=true&w=majority
   ```

### Step 5: Generate Session Secret

Generate a secure random secret key:

```bash
# macOS/Linux
openssl rand -base64 32

# Windows (PowerShell)
[Convert]::ToBase64String((1..32 | ForEach-Object {[byte]Get-Random -Max 256}))
```

Update `SESSION_SECRET` in `.env.local` with the generated key.

### Step 6: Create Directories

Create required directories:

```bash
mkdir -p media
mkdir -p public/media
```

### Step 7: Run Development Server

```bash
npm run dev
```

The application will be available at `http://localhost:3000`

### Step 8: Create Admin User (Optional)

To create an admin user manually, connect to MongoDB:

```bash
mongosh
use spotnet

# Insert admin user (with bcrypt hash of "Admin123!")
db.users.insertOne({
  id: 1,
  email: "admin@spotnet.com",
  username: "admin",
  password: "$2a$10$YJO.xxxxxxxxxxxxx", // Use bcrypt hash
  full_name: "Administrator",
  profile_pic: "/default-avatar.png",
  is_admin: true,
  region: "US",
  subscription_status: "premium",
  subscription_expiry: new Date(),
  created_at: new Date(),
  updated_at: new Date()
})
```

Or use the registration page and manually update the user in database:

```bash
db.users.updateOne(
  { email: "your-email@example.com" },
  { $set: { is_admin: true } }
)
```

## Development Workflow

### Running Development Server

```bash
npm run dev
```

### Building for Production

```bash
npm run build
npm start
```

### Code Quality

```bash
# Run linter
npm run lint

# Format code
npm run format
```

## Database Schema

The application automatically creates indexes on first run. Key collections:

### Users Collection
```javascript
{
  id: number,
  email: string (unique),
  username: string (unique),
  password: string (hashed),
  full_name: string,
  profile_pic: string,
  is_admin: boolean,
  subscription_status: string,
  created_at: date,
  updated_at: date
}
```

### Movies Collection
```javascript
{
  id: number,
  title: string,
  description: string,
  thumbnail: string,
  video_url: string,
  duration: number,
  category: string,
  language: string,
  is_premium: boolean,
  created_at: date
}
```

### Songs Collection
```javascript
{
  id: number,
  title: string,
  artist: string,
  album: string,
  cover_image: string,
  audio_url: string,
  duration: number,
  genre: string,
  is_premium: boolean,
  created_at: date
}
```

## Troubleshooting

### Port Already in Use

If port 3000 is already in use:

```bash
# macOS/Linux - Find and kill process
lsof -i :3000
kill -9 <PID>

# Or use different port
PORT=3001 npm run dev
```

### MongoDB Connection Error

1. Verify MongoDB is running:
   ```bash
   mongosh
   ```

2. Check connection string in `.env.local`

3. For MongoDB Atlas, whitelist your IP address

### Dependencies Issues

Clear cache and reinstall:

```bash
# Remove node_modules and lockfile
rm -rf node_modules package-lock.json

# Reinstall
npm install
```

### Build Errors

Clear Next.js cache:

```bash
rm -rf .next
npm run build
```

## Adding Content

### Add Movies

1. Go to http://localhost:3000/admin
2. Click "Add Movie"
3. Fill in movie details
4. Upload or link to video file
5. Click "Add Movie"

### Add Songs

1. Go to http://localhost:3000/admin
2. Click "Add Song"
3. Fill in song details
4. Upload or link to audio file
5. Click "Add Song"

## Deployment

### Deploy to Vercel

1. Push code to GitHub
2. Go to https://vercel.com
3. Import repository
4. Add environment variables
5. Deploy

### Deploy to Other Platforms

See the main README.md for deployment options.

## API Testing

Use the included API endpoints to test:

```bash
# Register
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "username": "testuser",
    "password": "Test123!",
    "fullName": "Test User"
  }'

# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "Test123!"
  }'

# Get current user
curl http://localhost:3000/api/auth/me
```

## Performance Optimization

1. Enable compression in `next.config.js`
2. Use image optimization
3. Enable caching headers
4. Use MongoDB indexes
5. Consider CDN for media files

## Security Considerations

1. Change default SESSION_SECRET in production
2. Use strong MongoDB passwords
3. Enable MongoDB authentication
4. Use HTTPS in production
5. Set secure cookie options
6. Validate all user inputs
7. Rate limit API endpoints
8. Keep dependencies updated

## Next Steps

1. Add more content (movies/songs)
2. Set up email notifications
3. Implement payment processing
4. Add real-time features
5. Deploy to production
6. Monitor performance and logs
7. Collect user feedback
8. Plan new features

## Support

For issues or questions:
1. Check the README.md
2. Review error logs
3. Check MongoDB connection
4. Verify environment variables
5. Open an issue on GitHub
