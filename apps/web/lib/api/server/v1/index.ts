import { Hono } from 'hono'
import type { HonoVariables } from '../types/hono'
import announcements from './announcements'
import awards from './awards'
import bikes from './bikes'
import goods from './goods'
import maintenance from './maintenance'
import notifications from './notifications'
import photo from './photo'
import publicRoute from './public'
import user from './user'
import userBike from './userBike'
import userGoods from './userGoods'

const ApiV1 = new Hono<{ Variables: HonoVariables }>()

ApiV1.route('/user', user)
ApiV1.route('/bikes', bikes)
ApiV1.route('/goods', goods)
ApiV1.route('/user-bike', userBike)
ApiV1.route('/user-goods', userGoods)
ApiV1.route('/maintenance', maintenance)
ApiV1.route('/public', publicRoute)
ApiV1.route('/photo', photo)
ApiV1.route('/notifications', notifications)
ApiV1.route('/announcements', announcements)
ApiV1.route('/awards', awards)

export default ApiV1
