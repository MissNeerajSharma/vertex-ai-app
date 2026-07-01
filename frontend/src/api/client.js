import axios from 'axios';
const api = axios.create({
    baseURL: '/api',
    headers: { 'Content-Type': 'application/json' },
});
export const chatApi = {
    start: () => api.post('/chat/start'),
    message: (session_id, message) => api.post('/chat/message', { session_id, message }),
};
export const itineraryApi = {
    generate: (session_id) => api.post('/itinerary/generate', { session_id }),
    get: (trip_id) => api.get(`/itinerary/${trip_id}`),
};
export const placesApi = {
    list: (params) => api.get('/places', { params }),
};
export default api;
