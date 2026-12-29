import { Hono } from 'hono'
import type { HonoVariables } from '../types/hono'
import announcements from './announcements'
import bikes from './bikes'
import goods from './goods'
import maintenance from './maintenance'
import notifications from './notifications'
import parkingPlaces from './parkingPlaces'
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
ApiV1.route('/parking-places', parkingPlaces)
ApiV1.route('/photo', photo)
ApiV1.route('/notifications', notifications)
ApiV1.route('/announcements', announcements)

export default ApiV1
