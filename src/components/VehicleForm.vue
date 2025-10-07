<template>
  <div class="vehicle-form">
    <h2>{{ editingVehicle ? 'Редактировать машину' : 'Создать новую машину' }}</h2>
    <form @submit.prevent="submitForm">
      <div class="form-group">
        <label for="name">Марка:</label>
        <input id="name" v-model="form.name" type="text" required />
      </div>

      <div class="form-group">
        <label for="model">Модель:</label>
        <input id="model" v-model="form.model" type="text" required />
      </div>

      <div class="form-group">
        <label for="year">Год:</label>
        <input id="year" v-model.number="form.year" type="number" min="1900" max="2024" required />
      </div>

      <div class="form-group">
        <label for="color">Цвет:</label>
        <input id="color" v-model="form.color" type="text" required />
      </div>

      <div class="form-group">
        <label for="price">Цена:</label>
        <input id="price" v-model.number="form.price" type="number" min="0" required />
      </div>

      <div v-if="!editingVehicle" class="form-group">
        <label>Координаты (автоматически генерируются):</label>
        <div class="coordinates-info">
          Широта: {{ form.latitude?.toFixed(6) }}, Долгота: {{ form.longitude?.toFixed(6) }}
        </div>
      </div>

      <div class="form-actions">
        <button type="submit" class="btn-submit" :disabled="loading">
          {{ editingVehicle ? 'Обновить' : 'Создать' }}
        </button>
        <button type="button" @click="cancel" class="btn-cancel">Отмена</button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch, defineEmits, defineProps } from 'vue'
import { useStore } from 'vuex'
import type { Vehicle, CreateVehicleRequest } from '@/types/vehicle'

interface Props {
  editingVehicle: Vehicle | null
}

const props = defineProps<Props>()
const emit = defineEmits<{
  saved: []
  cancelled: []
}>()

const store = useStore()
const loading = ref(false)

// Генерация случайных координат вокруг Москвы
const generateSpbCoordinates = () => {
  const minLat = 59.8
  const maxLat = 60.1
  const minLng = 30.1
  const maxLng = 30.5

  return {
    latitude: minLat + Math.random() * (maxLat - minLat),
    longitude: minLng + Math.random() * (maxLng - minLng),
  }
}

const form = reactive<CreateVehicleRequest & { latitude?: number; longitude?: number }>({
  name: '',
  model: '',
  year: new Date().getFullYear(),
  color: '',
  price: 0,
  ...generateSpbCoordinates(),
})

watch(
  () => props.editingVehicle,
  vehicle => {
    if (vehicle) {
      form.name = vehicle.name
      form.model = vehicle.model
      form.year = vehicle.year
      form.color = vehicle.color
      form.price = vehicle.price
      // Для редактирования не меняем координаты
      form.latitude = vehicle.latitude
      form.longitude = vehicle.longitude
    } else {
      resetForm()
    }
  },
)

const resetForm = () => {
  form.name = ''
  form.model = ''
  form.year = new Date().getFullYear()
  form.color = ''
  form.price = 0
  Object.assign(form, generateSpbCoordinates())
}

const submitForm = async () => {
  loading.value = true
  try {
    if (props.editingVehicle) {
      // При редактировании обновляем все поля
      await store.dispatch('updateVehicle', {
        id: props.editingVehicle.id,
        updates: {
          name: form.name,
          model: form.model,
          year: form.year,
          color: form.color,
          price: form.price,
        },
      })
    } else {
      // При создании включаем координаты
      await store.dispatch('createVehicle', {
        name: form.name,
        model: form.model,
        year: form.year,
        color: form.color,
        price: form.price,
        latitude: form.latitude,
        longitude: form.longitude,
      })
    }
    emit('saved')
    resetForm()
  } catch (error) {
    console.error('Error saving vehicle:', error)
  } finally {
    loading.value = false
  }
}

const cancel = () => {
  resetForm()
  emit('cancelled')
}
</script>

<style scoped>
.vehicle-form {
  padding: 20px;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.form-group {
  margin-bottom: 15px;
}

label {
  display: block;
  margin-bottom: 5px;
  font-weight: bold;
}

input {
  width: 100%;
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  box-sizing: border-box;
}

.coordinates-info {
  padding: 8px;
  background: #f8f9fa;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 14px;
  color: #666;
}

.form-actions {
  display: flex;
  gap: 10px;
  margin-top: 20px;
}

.btn-submit {
  padding: 10px 20px;
  background: #007bff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.btn-submit:disabled {
  background: #6c757d;
  cursor: not-allowed;
}

.btn-cancel {
  padding: 10px 20px;
  background: #6c757d;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
</style>
