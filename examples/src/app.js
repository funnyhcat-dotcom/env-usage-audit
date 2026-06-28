const port = process.env.PORT || 3000;
const db = process.env['DATABASE_URL'];
const jwt = process.env.JWT_SECRET;
const publicUrl = import.meta.env.PUBLIC_APP_URL;
console.log(port, db, jwt, publicUrl);
