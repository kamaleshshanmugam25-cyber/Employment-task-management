const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.resolve(__dirname, '../etms.db');

const db = new sqlite3.Database(dbPath);

db.allAsync = function (sql, params = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
};

db.getAsync = function (sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
};

db.runAsync = function (sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err) reject(err);
            else resolve({
                lastID: this.lastID,
                changes: this.changes
            });
        });
    });
};

async function initDatabase() {
    const schemaPath = path.resolve(__dirname, '../../database/schema.sql');

    if (!fs.existsSync(schemaPath)) {
        console.error('schema.sql not found:', schemaPath);
        return;
    }

    const schemaSql = fs.readFileSync(schemaPath, 'utf8');

    const statements = schemaSql
        .split(';')
        .map(s => s.trim())
        .filter(s => s.length > 0);

    for (const stmt of statements) {
        await db.runAsync(stmt);
    }

    console.log('Database initialized successfully.');
}

initDatabase().catch(err => {
    console.error('Database initialization error:', err);
});

module.exports = db;