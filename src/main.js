import './style.css'
import { registerSW } from 'virtual:pwa-register'
import { mountApp } from './ui/app.js'

registerSW({ immediate: true })
mountApp(document.querySelector('#app'))
