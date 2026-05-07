const express = require('express');

function keepAlive() {
    const app = express();
    const port = process.env.PORT || 3000;

    app.get('/', (req, res) => {
        res.send('Bot is alive!');
    });

    app.listen(port, '0.0.0.0', () => {
        console.log(`Server is running on port ${port}`);
        const domain = (process.env.REPLIT_DOMAINS || '').split(',')[0].trim();
        if (domain) {
            console.log(`Your link: https://${domain}`);
        }
    });
}

module.exports = keepAlive;
