# SpotNet - Music & Video Streaming Platform

SpotNet is a comprehensive music and video streaming platform built with Next.js 16, TypeScript, and MongoDB. This is a complete conversion from the original Python Flask application to a modern JavaScript/TypeScript stack.

## Features

- **User Authentication**: Register, login, and manage user profiles
- **Content Streaming**: Stream movies and music with HD/4K quality
- **Playlists**: Create and manage personalized playlists
- **Ratings & Comments**: Rate and comment on content
- **Premium Subscription**: Upgrade to premium for unlimited access
- **Social Features**: Connect with friends and share content
- **Chat**: Real-time messaging with other users
- **Admin Panel**: Manage content, users, and platform settings
- **Responsive Design**: Works on desktop, tablet, and mobile devices

## Tech Stack

- **Frontend**: Next.js 16, React 19, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes
- **Database**: MongoDB
- **Authentication**: Iron-session with custom session management
- **Real-time**: Socket.IO (for future enhancements)
- **Styling**: Tailwind CSS 4

## Project Structure

```
├── app/
│   ├── api/                    # API routes
│   │   ├── auth/              # Authentication endpoints
│   │   ├── content/           # Movies and songs endpoints
│   │   ├── user/              # User-specific endpoints
│   │   ├── admin/             # Admin endpoints
│   │   └── media/             # Media streaming
│   ├── (pages)/               # Page routes
│   ├── layout.tsx             # Root layout
│   ├── page.tsx               # Home page
│   └── globals.css            # Global styles
├── components/                # Reusable React components
├── lib/                       # Utility functions
│   ├── db.ts                  # Database connection
│   ├── types.ts               # TypeScript type definitions
│   ├── auth.ts                # Authentication utilities
│   └── session.ts             # Session management
├── public/                    # Static assets
├── next.config.js             # Next.js configuration
├── tailwind.config.ts         # Tailwind configuration
└── tsconfig.json              # TypeScript configuration
```

## Getting Started

### Prerequisites

- Node.js 18+ and npm/yarn/pnpm
- MongoDB instance (local or cloud)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd spotnet
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env.local
   ```

   Update `.env.local` with your configuration:
   ```
   MONGODB_URI=mongodb://localhost:27017
   MONGODB_DB=spotnet
   SESSION_SECRET=your-secret-key-here
   ```

4. **Run the development server**
   ```bash
   npm run dev
   ```

5. **Open your browser**
   Navigate to `http://localhost:3000`

## Usage

### User Registration & Login

1. Click "Sign Up" to create a new account
2. Fill in your email, username, full name, and password
3. Click "Sign Up" to create your account
4. Login with your credentials

### Browsing Content

- **Movies**: Navigate to "Movies" to browse and search movies by category
- **Music**: Navigate to "Music" to browse and search songs by genre
- **Details**: Click on any movie or song to view details, ratings, and comments

### Creating Playlists

1. Go to "My Playlists"
2. Click "Create Playlist"
3. Enter playlist name and description
4. Click "Create"

### Premium Subscription

1. Go to "Premium" or click the star icon on dashboard
2. Choose the Premium plan
3. Click "Upgrade to Premium"

### Admin Features (for admin users)

1. Go to "Admin Panel" from dashboard
2. Add movies or songs to the platform
3. Manage users and content

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/logout` - Logout user
- `GET /api/auth/me` - Get current user

### Content
- `GET /api/content/movies` - Get all movies
- `GET /api/content/movies/[id]` - Get movie details
- `GET /api/content/songs` - Get all songs
- `POST /api/content/rate` - Rate content
- `POST /api/content/comment` - Post comment

### User
- `GET /api/user/playlists` - Get user playlists
- `POST /api/user/playlists` - Create playlist
- `GET /api/user/profile/[username]` - Get user profile
- `PUT /api/user/edit-profile` - Update profile
- `GET /api/user/subscription` - Get subscription status
- `POST /api/user/subscription` - Create subscription

### Media
- `GET /api/media/stream/[id]` - Stream media

### Admin
- `GET /api/admin/check` - Check admin status
- `POST /api/admin/movies/add` - Add new movie
- `POST /api/admin/songs/add` - Add new song

## Database Schema

The application uses the following MongoDB collections:

- **users** - User accounts and profiles
- **movies** - Movie content
- **songs** - Song/music content
- **playlists** - User playlists
- **ratings** - User ratings
- **comments** - User comments
- **user_subscriptions** - Premium subscriptions
- **friends** - Friend relationships
- **messages** - Chat messages
- **notifications** - User notifications

## Customization

### Styling

All styling uses Tailwind CSS. Customize colors in `app/globals.css`:

```css
@theme inline {
  --color-primary: #ff6b6b;
  --color-secondary: #4ecdc4;
  /* ... more colors ... */
}
```

### Colors

- Primary: `#ff6b6b` (Red)
- Secondary: `#4ecdc4` (Teal)
- Accent: `#ffd93d` (Yellow)
- Dark: `#1a1a1a`
- Light: `#f5f5f5`

## Deployment

### Deploy to Vercel

1. Push your code to GitHub
2. Go to [vercel.com](https://vercel.com)
3. Import your repository
4. Add environment variables
5. Deploy

### Deploy to Other Platforms

The application can be deployed to any platform that supports Node.js:
- AWS
- Google Cloud
- Azure
- DigitalOcean
- Heroku

## Future Enhancements

- [ ] Real-time chat with Socket.IO
- [ ] Video upload feature
- [ ] Advanced recommendations
- [ ] Watch history
- [ ] Download for offline viewing
- [ ] Multi-language support
- [ ] Payment integration
- [ ] Mobile app

## Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the ISC License.

## Support

For support, email support@spotnet.com or open an issue on GitHub.

## Changelog

### v2.0.0 (Current)
- Complete rewrite in Next.js 16 with TypeScript
- Modernized UI with Tailwind CSS
- API route restructure
- Improved authentication
- Enhanced type safety

### v1.0.0
- Original Flask-based implementation
