const { createApp } = require('./app');
const port = process.env.PORT || 3000;
createApp().listen(port, () => console.log(`BibliotecaYa escuchando en http://localhost:${port}`));
