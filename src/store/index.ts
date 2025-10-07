import { createStore } from 'vuex'
import { vehiclesApi } from '@/services/api'
import type { Vehicle, CreateVehicleRequest, UpdateVehicleRequest } from '@/types/vehicle'

interface State {
  vehicles: Vehicle[]
  loading: boolean
  error: string | null
}

// Генератор ID для новых машин
let nextId = 1000

function generateId(): number {
  return nextId++
}

// Ключ для Local Storage
const STORAGE_KEY = 'vehicle-app-data'

// Загрузка из Local Storage
function loadFromLocalStorage(): Vehicle[] | null {
  try {
    const data = localStorage.getItem(STORAGE_KEY)
    if (!data) {
      return null
    }

    const parsedData = JSON.parse(data)

    // Проверяем, что это массив и содержит объекты с обязательными полями
    if (Array.isArray(parsedData) && parsedData.length > 0) {
      // Базовая валидация структуры данных
      const firstItem = parsedData[0]
      if (
        firstItem &&
        typeof firstItem.id === 'number' &&
        typeof firstItem.name === 'string' &&
        typeof firstItem.model === 'string'
      ) {
        return parsedData as Vehicle[]
      }
    }

    return null
  } catch (error) {
    console.error('Error loading from localStorage:', error)
    return null
  }
}

// Сохранение в Local Storage
function saveToLocalStorage(vehicles: Vehicle[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(vehicles))
  } catch (error) {
    console.error('Error saving to localStorage:', error)
  }
}

export default createStore<State>({
  state: {
    vehicles: [],
    loading: false,
    error: null,
  },

  mutations: {
    SET_LOADING(state, loading: boolean) {
      state.loading = loading
    },

    SET_VEHICLES(state, vehicles: Vehicle[]) {
      state.vehicles = vehicles
      // Сохраняем в Local Storage при установке данных
      saveToLocalStorage(vehicles)

      // Устанавливаем nextId больше максимального ID
      const maxId = Math.max(...vehicles.map(v => v.id), 0)
      nextId = maxId + 1
    },

    ADD_VEHICLE(state, vehicle: Vehicle) {
      state.vehicles.push(vehicle)
      saveToLocalStorage(state.vehicles)
    },

    UPDATE_VEHICLE(state, updatedVehicle: Vehicle) {
      const index = state.vehicles.findIndex(v => v.id === updatedVehicle.id)
      if (index !== -1) {
        state.vehicles.splice(index, 1, updatedVehicle)
        saveToLocalStorage(state.vehicles)
      }
    },

    REMOVE_VEHICLE(state, id: number) {
      state.vehicles = state.vehicles.filter(v => v.id !== id)
      saveToLocalStorage(state.vehicles)
    },

    SET_ERROR(state, error: string | null) {
      state.error = error
    },
  },

  actions: {
    async fetchVehicles({ commit, state }) {
      commit('SET_LOADING', true)
      commit('SET_ERROR', null)

      try {
        // Сначала проверяем есть ли данные в Local Storage
        const localData = loadFromLocalStorage()

        if (localData && localData.length > 0) {
          // Используем данные из Local Storage
          commit('SET_VEHICLES', localData)
        } else {
          // Загружаем с сервера только если в Local Storage пусто
          const vehicles = await vehiclesApi.getVehicles()
          commit('SET_VEHICLES', vehicles)
        }
      } catch (error) {
        commit('SET_ERROR', 'Ошибка при загрузке данных')
        console.error('Error fetching vehicles:', error)

        // Пробуем загрузить из Local Storage даже при ошибке сети
        const localData = loadFromLocalStorage()
        if (localData) {
          commit('SET_VEHICLES', localData)
        }
      } finally {
        commit('SET_LOADING', false)
      }
    },

    createVehicle({ commit, state }, vehicleData: CreateVehicleRequest) {
      commit('SET_ERROR', null)
      try {
        // Генерация координат в пределах Санкт-Петербурга
        const generateSpbCoordinates = () => {
          // Границы Санкт-Петербурга
          const minLat = 59.8 // южная граница
          const maxLat = 60.1 // северная граница
          const minLng = 30.1 // западная граница
          const maxLng = 30.5 // восточная граница

          return {
            latitude: minLat + Math.random() * (maxLat - minLat),
            longitude: minLng + Math.random() * (maxLng - minLng),
          }
        }

        const coordinates = generateSpbCoordinates()

        const newVehicle: Vehicle = {
          id: generateId(),
          name: vehicleData.name,
          model: vehicleData.model,
          year: vehicleData.year,
          color: vehicleData.color,
          price: vehicleData.price,
          latitude: vehicleData.latitude || coordinates.latitude,
          longitude: vehicleData.longitude || coordinates.longitude,
        }

        commit('ADD_VEHICLE', newVehicle)
        return newVehicle
      } catch (error) {
        commit('SET_ERROR', 'Ошибка при создании машины')
        console.error('Error creating vehicle:', error)
        throw error
      }
    },

    updateVehicle({ commit, state }, { id, updates }: { id: number; updates: UpdateVehicleRequest }) {
      commit('SET_ERROR', null)
      try {
        const vehicle = state.vehicles.find(v => v.id === id)
        if (!vehicle) {
          throw new Error('Машина не найдена')
        }

        const updatedVehicle: Vehicle = {
          ...vehicle,
          ...updates,
        }

        commit('UPDATE_VEHICLE', updatedVehicle)
        return updatedVehicle
      } catch (error) {
        commit('SET_ERROR', 'Ошибка при обновлении машины')
        console.error('Error updating vehicle:', error)
        throw error
      }
    },

    deleteVehicle({ commit, state }, id: number) {
      commit('SET_ERROR', null)
      try {
        const vehicle = state.vehicles.find(v => v.id === id)
        if (!vehicle) {
          throw new Error('Машина не найдена')
        }

        commit('REMOVE_VEHICLE', id)
      } catch (error) {
        commit('SET_ERROR', 'Ошибка при удалении машины')
        console.error('Error deleting vehicle:', error)
        throw error
      }
    },

    // Новое действие для сброса к исходным данным
    resetToServerData({ commit }) {
      commit('SET_ERROR', null)
      commit('SET_LOADING', true)

      vehiclesApi
        .getVehicles()
        .then(vehicles => {
          commit('SET_VEHICLES', vehicles)
          // Удаляем данные из Local Storage
          localStorage.removeItem(STORAGE_KEY)
        })
        .catch(error => {
          commit('SET_ERROR', 'Ошибка при сбросе данных')
          console.error('Error resetting data:', error)
        })
        .finally(() => {
          commit('SET_LOADING', false)
        })
    },
  },

  getters: {
    sortedByYear:
      state =>
      (order: 'asc' | 'desc' = 'asc') => {
        return [...state.vehicles].sort((a, b) => (order === 'asc' ? a.year - b.year : b.year - a.year))
      },

    sortedByPrice:
      state =>
      (order: 'asc' | 'desc' = 'asc') => {
        return [...state.vehicles].sort((a, b) => (order === 'asc' ? a.price - b.price : b.price - a.price))
      },

    getVehicleById: state => (id: number) => {
      return state.vehicles.find(vehicle => vehicle.id === id)
    },

    // Геттер для проверки есть ли локальные изменения
    hasLocalChanges: state => {
      return state.vehicles.some(vehicle => vehicle.id >= 1000) // ID >= 1000 - наши локальные
    },
  },
})
