export interface Vehicle {
  id: number
  name: string
  model: string
  year: number
  color: string
  price: number
  latitude: number
  longitude: number
}

export interface CreateVehicleRequest {
  name: string
  model: string
  year: number
  color: string
  price: number
  latitude?: number
  longitude?: number
}

export interface UpdateVehicleRequest {
  name?: string
  price?: number
  color?: string
  year?: number
}
