# Video Meeting App

A real-time video conferencing application built with React, TypeScript, Node.js, Express, and PostgreSQL. It features audio and video communication powered by WebRTC, real-time messaging and signaling with Socket.IO, user authentication with Clerk, and a responsive interface styled with Tailwind CSS.

## Features

- **User Authentication** – Secure authentication and user management powered by Clerk.
- **Create Meetings** – Create new video meetings with unique meeting IDs.
- **Join Meetings** – Join existing meetings using a meeting ID.
- **Real-Time Video and Audio** – Peer-to-peer communication powered by WebRTC.
- **Meeting Chat** – Exchange messages in real time, with chat history stored in PostgreSQL.
- **Meeting Invitations** – Send and receive invitations to join active meetings.
- **Participant Management** – View meeting participants and their connection status.
- **Audio and Video Controls** – Enable or disable your microphone and camera during a meeting.
- **Online User Presence** – Track users' online status in real time.
- **Meeting History** – View previous meetings and participant information.
- **Host Controls** – Meeting hosts can end meetings for all participants.

## Tech Stack

### Frontend
- React
- TypeScript
- Vite
- React Router
- Tailwind CSS
- Axios
- Clerk

### Backend
- Node.js
- Express
- TypeScript
- Socket.IO
- PostgreSQL
- Neon Database
- WebRTC

## Getting Started

### Prerequisites

Make sure you have the following installed:

- Node.js
- npm
- A Clerk account
- A Neon PostgreSQL database

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
   ```

2. Navigate to the project directory:

   ```bash
   cd YOUR_REPOSITORY
   ```

3. Install frontend dependencies:

   ```bash
   cd client
   npm install
   ```

4. Install backend dependencies:

   ```bash
   cd ../server
   npm install
   ```

### Environment Variables

Create a `.env` file in both the `client` and `server` directories.

**Client `.env`:**

```env
VITE_BASE_URL=http://localhost:3000
VITE_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
```

**Server `.env`:**

```env
PORT=3000
DATABASE_URL=your_neon_database_url
CLERK_SECRET_KEY=your_clerk_secret_key
CLERK_WEBHOOK_SECRET=your_clerk_webhook_secret
ORIGINS=http://localhost:5173
```

Make sure to configure your Clerk application and Neon database before starting the application.

### Running the Application

Start the backend:

```bash
cd server
npm run dev
```

Start the frontend in a separate terminal:

```bash
cd client
npm run dev
```

The application should now be available at:

```text
http://localhost:5173
```

## Screenshots

Add screenshots of your application here to showcase its interface.

Suggested screenshots:

- Dashboard
- Meeting Room
- Participant List
- Meeting Chat
- Meeting Invitations

## Project Structure

```text
video-meeting-app/
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── context/
│   │   └── ...
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── socket/
│   │   ├── ...
│   └── package.json
│
└── README.md
```

## Technologies and Concepts

This project incorporates several important web development concepts:

- WebRTC peer-to-peer communication.
- Socket.IO event-based real-time communication.
- REST API development with Express.
- Authentication and authorization with Clerk.
- Relational database design and SQL queries.
- React hooks and component-based architecture.
- TypeScript for type safety.
- Real-time user presence and connection management.

## License

This project is available for educational and portfolio purposes.
