const { defineConfig } = require('@vue/cli-service')
const bodyParser = require('body-parser')

const PRODUCT_SERVICE_URL = (
    process.env.VUE_APP_PRODUCT_SERVICE_URL ||
    'http://localhost:3002'
).replace(/\/$/, '')

const MAKELINE_SERVICE_URL = (
    process.env.VUE_APP_MAKELINE_SERVICE_URL ||
    'http://localhost:3001'
).replace(/\/$/, '')

const ANALYTICS_SERVICE_URL = (
    process.env.VUE_APP_ANALYTICS_SERVICE_URL ||
    'http://localhost:8000'
).replace(/\/$/, '')

module.exports = defineConfig({
    transpileDependencies: true,

    devServer: {
        port: 8081,
        host: '0.0.0.0',
        client: false,
        webSocketServer: false,

        setupMiddlewares: (middlewares, devServer) => {

            if (!devServer) {
                throw new Error('webpack-dev-server is not defined')
            }

            devServer.app.use(bodyParser.json())

            // Forward requests and preserve backend response status
            async function forward(url, res, options = {}) {
                try {
                    const response = await fetch(url, options)

                    res.status(response.status)
                        .type(response.headers.get('content-type')
                            || 'application/json')
                        .send(await response.text())

                } catch (error) {
                    console.error(error)
                    res.sendStatus(502)
                }
            }

            // Health check
            devServer.app.get('/health', (_, res) => {
                const version = process.env.APP_VERSION || '0.1.0'

                res.send({
                    status: 'ok',
                    version: version
                })
            })

            // Get all orders
            devServer.app.get('/api/orders', (_, res) => {
                forward(`${MAKELINE_SERVICE_URL}/orders`, res)
            })

            // Get a single order by ID
            devServer.app.get('/api/orders/:id', (req, res) => {
                forward(
                    `${MAKELINE_SERVICE_URL}/orders/${encodeURIComponent(req.params.id)}`,
                    res
                )
            })

            // Update order status
            devServer.app.patch('/api/orders/:id/status', (req, res) => {
                forward(
                    `${MAKELINE_SERVICE_URL}/orders/${encodeURIComponent(req.params.id)}/status`,
                    res,
                    {
                        method: 'PATCH',
                        body: JSON.stringify(req.body),
                        headers: {
                            'Content-Type': 'application/json'
                        }
                    }
                )
            })

            // Get all categories
            devServer.app.get('/api/categories', (_, res) => {
                forward(`${PRODUCT_SERVICE_URL}/categories`, res)
            })

            // Get fulfilled revenue by category
            devServer.app.get('/api/analytics/revenue', (_, res) => {
                forward(`${ANALYTICS_SERVICE_URL}/revenue`, res)
            })

            return middlewares
        }
    }
})