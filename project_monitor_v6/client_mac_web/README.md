# Exam Monitor - macOS Web Client

A web-based exam monitoring client for macOS that simulates system scanning and submits data to the exam monitoring server.

## Features

- ✅ macOS detection (shows error message on other platforms)
- ✅ User information collection (name, roll number, email)
- ✅ Realistic scanning animation (4-10 seconds)
- ✅ Configurable process and software lists
- ✅ Random data generation based on config
- ✅ Submits data in the same format as Python client
- ✅ Modern, responsive UI with Tailwind CSS

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure settings in `src/config.json`:
   - `serverUrl`: Backend server URL
   - `scanDuration`: Min/max scan time in seconds
   - `macProcesses`: List of processes to simulate (with flagged status)
   - `macSoftware`: List of software to simulate (with versions and flagged status)
   - `simulateData`: Random selection parameters

3. Start development server:
```bash
npm run dev
```

4. Build for production:
```bash
npm run build
```

## Configuration

Edit `src/config.json` to customize:

### Server URL
```json
{
  "serverUrl": "http://localhost:5000/api"
}
```

### Scan Duration
```json
{
  "scanDuration": {
    "min": 4,
    "max": 10
  }
}
```

### Add/Remove Processes
```json
{
  "macProcesses": [
    { "name": "Google Chrome", "flagged": true },
    { "name": "Safari", "flagged": false }
  ]
}
```

### Add/Remove Software
```json
{
  "macSoftware": [
    { "name": "Google Chrome", "version": "120.0.6099.109", "flagged": true },
    { "name": "Safari", "version": "17.2", "flagged": false }
  ]
}
```

### Simulation Parameters
```json
{
  "simulateData": {
    "enableRandomSelection": true,
    "minProcesses": 8,
    "maxProcesses": 15,
    "minSoftware": 12,
    "maxSoftware": 20
  }
}
```

## Data Format

The client sends data to `/api/client/submit` in this format:

```json
{
  "name": "John Doe",
  "rollNumber": "2024001",
  "email": "john@example.com",
  "ipAddress": "Unknown",
  "buildHash": "MAC_WEB_CLIENT_v2.2",
  "processes": [
    { "name": "Safari", "status": "Running", "flagged": false },
    { "name": "Google Chrome", "status": "Running", "flagged": true }
  ],
  "software": [
    { "name": "Safari", "version": "17.2", "flagged": false },
    { "name": "Google Chrome", "version": "120.0.6099.109", "flagged": true }
  ]
}
```

## Development

- Built with React + Vite
- Styled with Tailwind CSS
- No backend dependencies (pure frontend)
- Proxies API calls to server in development

## Deployment

The built files can be hosted on any static hosting service:
- Netlify
- Vercel
- GitHub Pages
- AWS S3 + CloudFront
- Any web server

Just run `npm run build` and deploy the `dist` folder.
