import axios from 'axios'
import type { Vehicle } from '@/types/vehicle'

const API_BASE_URL = 'https://ofc-test-01.tspb.su/test-task'

const api = axios.create({
  baseURL: API_BASE_URL,
})

export const vehiclesApi = {
  // Получить все машины
  async getVehicles(): Promise<Vehicle[]> {
    const response = await api.get<Vehicle[]>('/vehicles')
    return response.data
  },
}
