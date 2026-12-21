// Optional playlist baked into the package: the TV opens it at first start, nothing to type with the remote.
// Xtream Codes: url + user + pass. M3U: m3u (address of the file). name is optional.
// Leave empty to get the "add a playlist" screen. Do not commit this file once it holds a password.
var OZ = window.OZ || {};
OZ.defaults = {
    name: '',
    url: '',
    user: '',
    pass: '',
    m3u: ''
};
