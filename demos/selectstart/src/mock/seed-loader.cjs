// CommonJS so both webpack and plain Node can load the JSON seed
module.exports = require('./seed.json');
module.exports.__meta = require('./seed-meta.json');
