const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const files = ['node_modules/three/build/three.min.js', ...['core', 'world', 'vehicles', 'police', 'dialogue', 'game', 'audio', 'render', 'ui'].map(n => `src/${n}.js`)];
const scripts = files.map(f => '<script>\n' + read(f).replace(/<\/script/g, '<\\/script') + '\n</script>').join('\n');
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist/index.html'), read('src/index.html').replace('<!--SCRIPTS-->', () => scripts));
console.log('built', fs.statSync(path.join(__dirname, 'dist/index.html')).size);
