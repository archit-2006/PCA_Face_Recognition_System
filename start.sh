#!/bin/bash
# PCA Eigenface Recognition App - Startup Script

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║   PCA Eigenface Recognition System           ║"
echo "║   Based on Erwin et al., IOP 2019            ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

# Check Python
if ! command -v python3 &>/dev/null; then echo "❌ Python3 not found."; exit 1; fi

# Check Node
if ! command -v node &>/dev/null; then echo "❌ Node.js not found."; exit 1; fi

# Install backend deps
echo "📦 Installing backend dependencies..."
cd backend
pip install -r requirements.txt --break-system-packages -q
cd ..

# Install frontend deps
echo "📦 Installing frontend dependencies..."
cd frontend
npm install --silent
cd ..

echo ""
echo "🚀 Starting backend (FastAPI) on http://localhost:8000 ..."
cd backend && uvicorn main:app --reload --port 8000 &
BACKEND_PID=$!
cd ..

sleep 2

echo "🚀 Starting frontend (Vite/React) on http://localhost:5173 ..."
cd frontend && npm run dev &
FRONTEND_PID=$!
cd ..

echo ""
echo "✅ App running!"
echo "   Frontend → http://localhost:5173"
echo "   Backend  → http://localhost:8000"
echo "   API docs → http://localhost:8000/docs"
echo ""
echo "Press Ctrl+C to stop both servers."

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; echo 'Stopped.'" SIGINT SIGTERM
wait
