<template>
  <div class="vehicle-list">
    <div class="controls">
      <div class="sort-controls">
        <!-- Кнопка сброса -->
        <button v-if="hasLocalChanges" @click="resetData" class="reset-btn">Сбросить к исходным данным</button>
        <button @click="handleYearSort" class="sort-btn">
          Сортировать по году {{ sortOrder === 'asc' ? '↑' : '↓' }}
        </button>
        <button @click="handlePriceSort" class="sort-btn">
          Сортировать по цене {{ sortOrder === 'asc' ? '↑' : '↓' }}
        </button>
      </div>
    </div>

    <div v-if="loading" class="loading">Загрузка...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else class="vehicles-grid">
      <div v-for="vehicle in sortedVehicles" :key="vehicle.id" class="vehicle-card">
        <div class="vehicle-info">
          <h3>{{ vehicle.name }} {{ vehicle.model }}</h3>
          <p>Год: {{ vehicle.year }}</p>
          <p>Цена: ${{ vehicle.price.toLocaleString() }}</p>
          <p>Цвет: {{ vehicle.color }}</p>
        </div>
        <div class="vehicle-actions">
          <button @click="editVehicle(vehicle)" class="btn-edit">Редактировать</button>
          <button @click="deleteVehicle(vehicle.id)" class="btn-delete">Удалить</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, defineProps } from 'vue'
import { useStore } from 'vuex'
import type { Vehicle } from '@/types/vehicle'

interface Props {
  onEdit: (vehicle: Vehicle) => void
}

const props = defineProps<Props>()

const store = useStore()
const sortBy = ref<'year' | 'price'>('year')
const sortOrder = ref<'asc' | 'desc'>('asc')

const loading = computed(() => store.state.loading)
const error = computed(() => store.state.error)
const vehicles = computed(() => store.state.vehicles)

// Добавляем computed для проверки локальных изменений
const hasLocalChanges = computed(() => store.getters.hasLocalChanges)

// Метод для сброса данных
const resetData = async () => {
  if (confirm('Вы уверены, что хотите сбросить все изменения и вернуться к исходным данным?')) {
    try {
      await store.dispatch('resetToServerData')
    } catch (error) {
      console.error('Error resetting data:', error)
    }
  }
}

const sortedVehicles = computed(() => {
  if (sortBy.value === 'year') {
    return store.getters.sortedByYear(sortOrder.value)
  } else {
    return store.getters.sortedByPrice(sortOrder.value)
  }
})

// Методы для обработки кликов
const handleYearSort = () => {
  if (sortBy.value === 'year') {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortBy.value = 'year'
    sortOrder.value = 'asc'
  }
}

const handlePriceSort = () => {
  if (sortBy.value === 'price') {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortBy.value = 'price'
    sortOrder.value = 'asc'
  }
}

const deleteVehicle = async (id: number) => {
  if (confirm('Вы уверены, что хотите удалить эту машину?')) {
    try {
      await store.dispatch('deleteVehicle', id)
    } catch (error) {
      console.error('Error deleting vehicle:', error)
    }
  }
}

const editVehicle = (vehicle: Vehicle) => {
  props.onEdit(vehicle)
}
</script>

<style scoped>
.vehicle-list {
  padding: 20px;
}

.controls {
  margin-bottom: 20px;
}

.sort-controls {
  display: flex;
  gap: 10px;
}

.sort-btn {
  padding: 8px 16px;
  background: #007bff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.sort-btn:hover {
  background: #0056b3;
}

.vehicles-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 20px;
}

.vehicle-card {
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 16px;
  background: white;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.vehicle-info h3 {
  margin: 0 0 10px 0;
  color: #333;
}

.vehicle-actions {
  margin-top: 15px;
  display: flex;
  gap: 10px;
}

.btn-edit {
  padding: 6px 12px;
  background: #28a745;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.btn-delete {
  padding: 6px 12px;
  background: #dc3545;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.loading,
.error {
  text-align: center;
  padding: 20px;
  font-size: 18px;
}

.error {
  color: #dc3545;
}
</style>
