const db = require('./config/db');

async function seedDepartments() {
    try {
        await db.runAsync(`
            INSERT OR IGNORE INTO departments (id, name, description)
            VALUES
            (1, 'Engineering', 'Software Development, DevOps, and Quality Assurance'),
            (2, 'Design & UI/UX', 'Product design, design systems, and user experience'),
            (3, 'Marketing & Growth', 'Digital marketing, client outreach, and content'),
            (4, 'Human Resources', 'Talent acquisition, operations, and company culture')
        `);

        console.log('Departments added successfully.');

        const departments = await db.allAsync(
            'SELECT * FROM departments ORDER BY id'
        );

        console.table(departments);

        process.exit(0);
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

seedDepartments();