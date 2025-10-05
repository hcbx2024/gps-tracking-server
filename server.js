const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const locations = {};
const activeDevices = new Set(); // Dispositivos que han enviado ubicación

function formatDateTime(date) {
  return date.toLocaleString('es-PE', { timeZone: 'America/Lima' });
}

io.on('connection', (socket) => {
  console.log('🔌 Nueva conexión Socket.IO:', socket.id);

  socket.on('send_location', (data) => {
    processLocation(data, socket);
  });

  socket.on('update_location', (data) => {
    const formattedData = {
      device_id: data.device_id || socket.id,
      device_name: data.device_name || 'Unknown Device',
      lat: data.latitude || data.lat,
      lng: data.longitude || data.lng,
      accuracy: data.accuracy || 0,
      timestamp: data.timestamp
    };
    processLocation(formattedData, socket);
  });

  socket.on('disconnect', () => {
    console.log('❌ Desconectado:', socket.id);
    
    for (const [deviceId, location] of Object.entries(locations)) {
      if (location.socket_id === socket.id) {
        delete locations[deviceId];
        activeDevices.delete(deviceId);
        console.log(`🗑️ Dispositivo eliminado: ${deviceId}`);
        console.log(`📱 Dispositivos GPS activos: ${activeDevices.size}`);
        io.emit('location_update', locations);
        break;
      }
    }
  });
});

function processLocation(data, socket) {
  if (!data.device_id || !data.lat || !data.lng) {
    return;
  }

  if (data.lat === 0 && data.lng === 0) {
    return;
  }

  if (Math.abs(data.lat) > 90 || Math.abs(data.lng) > 180) {
    return;
  }

  const now = new Date();
  const locationData = {
    device_id: data.device_id,
    device_name: data.device_name,
    lat: data.lat,
    lng: data.lng,
    accuracy: data.accuracy,
    socket_id: socket.id,
    last_update: now
  };

  locations[data.device_id] = locationData;
  activeDevices.add(data.device_id);

  console.log(`📍 ${data.device_name} (${data.device_id})`);
  console.log(`   Lat: ${data.lat}, Lng: ${data.lng}, ±${data.accuracy}m`);
  console.log(`   ⏰ ${formatDateTime(now)}`);
  console.log(`   📱 Dispositivos GPS activos: ${activeDevices.size}\n`);

  io.emit('location_update', locations);
}

app.get('/locations', (req, res) => {
  res.json(locations);
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
});