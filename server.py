#!/usr/bin/env python3
"""
GestureVerse - Optional Python Backend Server
Serves the static application and provides API endpoints for advanced features.
"""

import http.server
import socketserver
import json
import os
import sys
from pathlib import Path
from datetime import datetime

# Configuration
PORT = int(os.environ.get('PORT', 8000))
HOST = os.environ.get('HOST', '0.0.0.0')
STATIC_DIR = Path(__file__).parent / 'dist'

class GestureVerseHandler(http.server.SimpleHTTPRequestHandler):
    """Custom HTTP handler with API endpoints and security headers."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(STATIC_DIR), **kwargs)

    def end_headers(self):
        # Security headers
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('X-XSS-Protection', '1; mode=block')
        self.send_header('Referrer-Policy', 'strict-origin-when-cross-origin')
        self.send_header('Permissions-Policy', 'camera=(self), microphone=()')

        # CORS for development
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')

        # Cache control for static assets
        if self.path.startswith('/assets/'):
            self.send_header('Cache-Control', 'public, max-age=31536000')
        else:
            self.send_header('Cache-Control', 'no-cache')

        super().end_headers()

    def do_GET(self):
        """Handle GET requests."""
        # API endpoints
        if self.path == '/api/health':
            self.send_json_response({'status': 'ok', 'timestamp': datetime.now().isoformat()})
            return

        if self.path == '/api/version':
            self.send_json_response({
                'name': 'GestureVerse',
                'version': '1.0.0',
                'stack': ['MediaPipe', 'Three.js', 'Vanilla JS']
            })
            return

        # Serve index.html for SPA routing
        if self.path in ['/draw', '/super', '/settings']:
            self.path = '/'

        # Default static file serving
        super().do_GET()

    def do_POST(self):
        """Handle POST requests."""
        if self.path == '/api/feedback':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length)

            try:
                data = json.loads(body)
                # Log feedback (in production, store to database)
                print(f"[FEEDBACK] {datetime.now().isoformat()}: {data}")
                self.send_json_response({'success': True})
            except json.JSONDecodeError:
                self.send_json_response({'error': 'Invalid JSON'}, 400)
            return

        if self.path == '/api/share':
            # Handle sharing endpoint
            self.send_json_response({'url': 'https://gestureverse.app/shared/123'})
            return

        self.send_error(404)

    def do_OPTIONS(self):
        """Handle CORS preflight."""
        self.send_response(200)
        self.end_headers()

    def send_json_response(self, data, status=200):
        """Send JSON response."""
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())

    def log_message(self, format, *args):
        """Custom logging."""
        print(f"[{datetime.now().isoformat()}] {args[0]}")


def create_ssl_context():
    """Create SSL context for HTTPS (development only)."""
    import ssl
    context = ssl.create_default_context(ssl.Purpose.CLIENT_AUTH)

    # Generate self-signed cert if not exists
    cert_file = Path('server.crt')
    key_file = Path('server.key')

    if not cert_file.exists() or not key_file.exists():
        print("Generating self-signed certificate...")
        os.system('openssl req -x509 -newkey rsa:2048 -keyout server.key -out server.crt -days 365 -nodes -subj "/CN=localhost"')

    context.load_cert_chain(str(cert_file), str(key_file))
    return context


def main():
    """Main entry point."""
    print(f"""
╔══════════════════════════════════════════╗
║           GESTUREVERSE SERVER            ║
╠══════════════════════════════════════════╣
║  Version: 1.0.0                          ║
║  Port:   {PORT}                            ║
║  Host:   {HOST}                     ║
╚══════════════════════════════════════════╝
    """)

    # Check if dist directory exists
    if not STATIC_DIR.exists():
        print(f"ERROR: Build directory '{STATIC_DIR}' not found.")
        print("Please run 'npm run build' first.")
        sys.exit(1)

    # Create server
    with socketserver.TCPServer((HOST, PORT), GestureVerseHandler) as httpd:
        print(f"Serving at http://{HOST}:{PORT}")
        print("Press Ctrl+C to stop")

        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nShutting down...")


if __name__ == '__main__':
    main()
