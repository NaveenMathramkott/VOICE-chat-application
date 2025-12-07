# Chat Application Backend

A full-featured real-time chat application backend built with Node.js, Express.js, Socket.IO, MongoDB, and Firebase.

## Features

- 🔐 **Authentication & Authorization** - JWT-based authentication with access and refresh tokens
- 💬 **Real-time Messaging** - Socket.IO for instant message delivery
- 👥 **Direct & Group Chats** - Support for one-on-one and group conversations
- 📁 **File Uploads** - Firebase Storage integration for images, videos, audio, and documents
- 🔔 **Push Notifications** - Firebase Cloud Messaging for mobile notifications
- ✅ **Read Receipts** - Track message delivery and read status
- ✏️ **Message Editing** - Edit sent messages within time limits
- 🗑️ **Message Deletion** - Delete messages for yourself or everyone
- 📞 **Voice/Video Calls** - WebRTC signaling for audio/video calls
- 🟢 **Online Status** - Real-time user presence tracking
- ⌨️ **Typing Indicators** - See when others are typing
- 🔍 **User Search** - Find users by username or email

## Tech Stack

- **Runtime:** Node.js (ES Modules)
- **Framework:** Express.js
- **Database:** MongoDB with Mongoose
- **Real-time:** Socket.IO
- **File Storage:** Firebase Storage
- **Push Notifications:** Firebase Admin SDK
- **Authentication:** JWT (jsonwebtoken)
- **Validation:** express-validator
- **File Upload:** Multer
- **Security:** Helmet, CORS

## Installation

### Prerequisites

- Node.js (v16 or higher)
- MongoDB (local or Atlas)

- Firebase Project (for notifications)

### Setup

1. **Clone the repository**
   ```bash
   cd backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   
   Create a `.env` file in the backend directory and add the following:

   ```env
   # Server Configuration
   PORT=5000
   NODE_ENV=development

   # Database Configuration
   MONGODB_URI=mongodb://localhost:27017/chat-app

   # JWT Configuration
   JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
   JWT_REFRESH_SECRET=your-super-secret-refresh-token-key-change-this
   JWT_EXPIRE=1d
   JWT_REFRESH_EXPIRE=7d

   # Firebase Configuration
   FIREBASE_PROJECT_ID=your-firebase-project-id
   FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nyour-firebase-private-key\n-----END PRIVATE KEY-----\n"
   FIREBASE_CLIENT_EMAIL=your-firebase-client-email
   FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com

   # CORS Configuration
   CORS_ORIGIN=http://localhost:3000

   # File Upload Limits (in bytes)
   MAX_FILE_SIZE=10485760
   MAX_IMAGE_SIZE=5242880
   MAX_VIDEO_SIZE=52428800
   ```

4. **Start the server**

   Development mode:
   ```bash
   npm run dev
   ```

   Production mode:
   ```bash
   npm start
   ```

The server will start on `http://localhost:5000`

## API Endpoints

### Authentication

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/auth/register` | Register new user | No |
| POST | `/api/auth/login` | Login user | No |
| POST | `/api/auth/logout` | Logout user | Yes |
| POST | `/api/auth/refresh-token` | Refresh access token | No |
| GET | `/api/auth/me` | Get current user | Yes |

### Users

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/users/profile/:userId` | Get user profile | Yes |
| PUT | `/api/users/profile` | Update profile | Yes |
| GET | `/api/users/search?q=query` | Search users | Yes |
| PUT | `/api/users/status` | Update status | Yes |
| GET | `/api/users/contacts` | Get contacts | Yes |
| PUT | `/api/users/fcm-token` | Update FCM token | Yes |

### Chats

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/chats` | Create chat | Yes |
| GET | `/api/chats` | Get user chats | Yes |
| GET | `/api/chats/:chatId` | Get chat details | Yes |
| PUT | `/api/chats/:chatId` | Update group chat | Yes |
| DELETE | `/api/chats/:chatId` | Delete chat | Yes |
| POST | `/api/chats/:chatId/leave` | Leave group chat | Yes |

### Messages

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/messages` | Send message | Yes |
| GET | `/api/messages/:chatId` | Get chat messages | Yes |
| GET | `/api/messages/single/:messageId` | Get single message | Yes |
| PUT | `/api/messages/:chatId/read` | Mark messages as read | Yes |
| PUT | `/api/messages/:messageId` | Edit message | Yes |
| DELETE | `/api/messages/:messageId` | Delete message | Yes |

### File Upload

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/upload` | Upload single file | Yes |
| POST | `/api/upload/multiple` | Upload multiple files | Yes |
| DELETE | `/api/upload/:key` | Delete file | Yes |

### Notifications

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/notifications` | Get notifications | Yes |
| GET | `/api/notifications/unread-count` | Get unread count | Yes |
| PUT | `/api/notifications/mark-all-read` | Mark all as read | Yes |
| PUT | `/api/notifications/:id/read` | Mark as read | Yes |
| DELETE | `/api/notifications/:id` | Delete notification | Yes |
| DELETE | `/api/notifications` | Clear all notifications | Yes |

## Socket.IO Events

### Client → Server

| Event | Description | Payload |
|-------|-------------|---------|
| `connection` | Connect to server | `{ token }` |
| `join_chat` | Join a chat room | `{ chatId }` |
| `leave_chat` | Leave a chat room | `{ chatId }` |
| `send_message` | Send a message | `{ chatId, content, messageType, ... }` |
| `typing` | User is typing | `{ chatId }` |
| `stop_typing` | User stopped typing | `{ chatId }` |
| `message_read` | Mark message as read | `{ messageId, chatId }` |
| `call_initiate` | Initiate call | `{ receiverId, callType }` |
| `call_accept` | Accept call | `{ callId, callerId }` |
| `call_reject` | Reject call | `{ callId, callerId }` |
| `call_end` | End call | `{ callId, otherUserId }` |
| `webrtc_offer` | WebRTC offer | `{ receiverId, offer }` |
| `webrtc_answer` | WebRTC answer | `{ callerId, answer }` |
| `webrtc_ice_candidate` | ICE candidate | `{ receiverId, candidate }` |

### Server → Client

| Event | Description | Payload |
|-------|-------------|---------|
| `receive_message` | New message received | `{ message, chatId }` |
| `typing` | User is typing | `{ chatId, userId, username }` |
| `stop_typing` | User stopped typing | `{ chatId, userId }` |
| `message_read` | Message read | `{ messageId, userId, chatId }` |
| `user_online` | User came online | `{ userId }` |
| `user_offline` | User went offline | `{ userId }` |
| `call_initiate` | Incoming call | `{ callId, caller, callType, roomId }` |
| `call_accept` | Call accepted | `{ callId, roomId }` |
| `call_reject` | Call rejected | `{ callId }` |
| `call_end` | Call ended | `{ callId }` |
| `webrtc_offer` | WebRTC offer | `{ senderId, offer }` |
| `webrtc_answer` | WebRTC answer | `{ senderId, answer }` |
| `webrtc_ice_candidate` | ICE candidate | `{ senderId, candidate }` |

## Project Structure

```
backend/
├── src/
│   ├── config/
│   │   ├── database.js          # MongoDB connection
│   │   ├── firebase.config.js   # Firebase Admin SDK + Storage
│   │   └── constants.js         # App constants
│   ├── models/
│   │   ├── User.js              # User model
│   │   ├── Message.js           # Message model
│   │   ├── Chat.js              # Chat model
│   │   ├── Notification.js      # Notification model
│   │   └── Call.js              # Call model
│   ├── middleware/
│   │   ├── auth.js              # JWT authentication
│   │   ├── upload.js            # File upload handling
│   │   └── errorHandler.js     # Error handling
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── user.controller.js
│   │   ├── chat.controller.js
│   │   ├── message.controller.js
│   │   ├── upload.controller.js
│   │   └── notification.controller.js
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── user.routes.js
│   │   ├── chat.routes.js
│   │   ├── message.routes.js
│   │   ├── upload.routes.js
│   │   └── notification.routes.js
│   ├── services/
│   │   ├── socket.service.js    # Socket.IO real-time
│   │   ├── notification.service.js # Push notifications
│   │   └── firebase-storage.service.js # Firebase Storage operations
│   ├── utils/
│   │   ├── validators.js        # Input validation
│   │   ├── helpers.js           # Helper functions
│   │   └── jwt.js               # JWT utilities
│   └── server.js                # Entry point
├── .env
├── .gitignore
├── package.json
└── README.md
```

## Development

### Running Tests

```bash
npm test
```

### Code Formatting

The project uses ES Modules. Make sure all imports use `.js` extensions.

## Security Features

- ✅ JWT-based authentication
- ✅ Password hashing with bcrypt
- ✅ Helmet for security headers
- ✅ CORS configuration
- ✅ Request validation
- ✅ File type & size restrictions
- ✅ Environment variable protection

## Error Handling

The API uses consistent error response format:

```json
{
  "success": false,
  "message": "Error message"
}
```

Success responses:

```json
{
  "success": true,
  "message": "Success message",
  "data": {}
}
```

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the ISC License.

## Support

For support, email your-email@example.com or open an issue in the repository.
