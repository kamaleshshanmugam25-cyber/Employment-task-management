const db = require('./config/db');

async function migrate() {
    try {
        await db.runAsync(`
            ALTER TABLE project_members
            ADD COLUMN status VARCHAR(20) DEFAULT 'pending'
        `);

        console.log('✅ status column added to project_members');
    } catch (err) {
        if (err.message.includes('duplicate column name')) {
            console.log('ℹ️ status column already exists');
        } else {
            console.error('❌ Migration error:', err.message);
        }
    }

    process.exit(0);
}

migrate();