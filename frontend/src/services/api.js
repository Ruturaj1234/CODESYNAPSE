import axios from 'axios'
import { auth } from './firebase'

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const api = axios.create({ baseURL: BASE_URL })

// Attach Firebase ID token to every request
api.interceptors.request.use(async (config) => {
  const user = auth.currentUser
  if (user) {
    const token = await user.getIdToken()
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Execution API
export const runCode = (language, code, stdin = '') =>
  api.post('/api/execution/run', { language, code, stdin }).then(r => r.data)

export const runCodePublic = (language, code, stdin = '') =>
  api.post('/api/execution/run-public', { language, code, stdin }).then(r => r.data)

// AI Tutor API
export const explainCode = (code, language, tutorLanguage = 'english', context = null) =>
  api.post('/api/ai/explain-code', { code, language, tutor_language: tutorLanguage, context }).then(r => r.data)

export const explainError = (code, error, language, tutorLanguage = 'english') =>
  api.post('/api/ai/explain-error', { code, error, language, tutor_language: tutorLanguage }).then(r => r.data)

export const explainStep = (code, step, language, tutorLanguage = 'english') =>
  api.post('/api/ai/explain-step', { code, step, language, tutor_language: tutorLanguage }).then(r => r.data)

export const explainConcept = (concept, tutorLanguage = 'english', exampleCode = null) =>
  api.post('/api/ai/concept', { concept, tutor_language: tutorLanguage, example_code: exampleCode }).then(r => r.data)

export const chatWithTutor = (messages, tutorLanguage = 'english', codeContext = null) =>
  api.post('/api/ai/chat', { messages, tutor_language: tutorLanguage, code_context: codeContext }).then(r => r.data)

// Users API
export const createUserProfile = (uid, email, name, role = 'student') =>
  api.post('/api/users/create', { uid, email, name, role }).then(r => r.data)

export const getMyProfile = () =>
  api.get('/api/users/me').then(r => r.data)

export const updateProfile = (data) =>
  api.put('/api/users/me', data).then(r => r.data)

export const getAllUsers = () =>
  api.get('/api/users/all').then(r => r.data)

export const setUserRole = (uid, role) =>
  api.put(`/api/users/${uid}/role`, null, { params: { role } }).then(r => r.data)

export const setUserStatus = (uid, status) =>
  api.put(`/api/users/${uid}/status`, null, { params: { status } }).then(r => r.data)

// Admin API
export const adminLogin = (email, password) =>
  api.post('/api/admin/login', { email, password }).then(r => r.data)

export const initAdmin = () =>
  api.post('/api/admin/init').then(r => r.data)

export const getAdminStats = () =>
  api.get('/api/admin/stats').then(r => r.data)

export const getAdminUsers = () =>
  api.get('/api/admin/users').then(r => r.data)

export const handleApproval = (uid, action, reason = null) =>
  api.post('/api/admin/approve', { uid, action, reason }).then(r => r.data)

export const checkMyStatus = () =>
  api.get('/api/users/status/check').then(r => r.data)

// Courses API
export const getCourses = () =>
  api.get('/api/courses/').then(r => r.data)

export const getMyCourses = () =>
  api.get('/api/courses/my').then(r => r.data)

export const getCourse = (id) =>
  api.get(`/api/courses/${id}`).then(r => r.data)

export const createCourse = (data) =>
  api.post('/api/courses/', data).then(r => r.data)

export const updateCourse = (id, data) =>
  api.put(`/api/courses/${id}`, data).then(r => r.data)

export const deleteCourse = (id) =>
  api.delete(`/api/courses/${id}`).then(r => r.data)

export const publishCourse = (id) =>
  api.put(`/api/courses/${id}/publish`).then(r => r.data)

export const unpublishCourse = (id) =>
  api.put(`/api/courses/${id}/unpublish`).then(r => r.data)

// Lessons
export const getCourseLessons = (courseId) =>
  api.get(`/api/courses/${courseId}/lessons`).then(r => r.data)

export const addLesson = (courseId, data) =>
  api.post(`/api/courses/${courseId}/lessons`, data).then(r => r.data)

export const updateLesson = (courseId, lessonId, data) =>
  api.put(`/api/courses/${courseId}/lessons/${lessonId}`, data).then(r => r.data)

export const deleteLesson = (courseId, lessonId) =>
  api.delete(`/api/courses/${courseId}/lessons/${lessonId}`).then(r => r.data)

// Questions
export const getCourseQuestions = (courseId) =>
  api.get(`/api/courses/${courseId}/questions`).then(r => r.data)

export const addQuestion = (courseId, data) =>
  api.post(`/api/courses/${courseId}/questions`, data).then(r => r.data)

export const deleteQuestion = (courseId, questionId) =>
  api.delete(`/api/courses/${courseId}/questions/${questionId}`).then(r => r.data)

// Quizzes
export const getCourseQuizzes = (courseId) =>
  api.get(`/api/courses/${courseId}/quizzes`).then(r => r.data)

export const addQuiz = (courseId, data) =>
  api.post(`/api/courses/${courseId}/quizzes`, data).then(r => r.data)

export const deleteQuiz = (courseId, quizId) =>
  api.delete(`/api/courses/${courseId}/quizzes/${quizId}`).then(r => r.data)

// Enrollment
export const enrollCourse = (courseId) =>
  api.post(`/api/courses/${courseId}/enroll`).then(r => r.data)

export const getEnrollmentStatus = (courseId) =>
  api.get(`/api/courses/${courseId}/enrollment-status`).then(r => r.data)

export const getCourseStudents = (courseId) =>
  api.get(`/api/courses/${courseId}/students`).then(r => r.data)

export const completeLesson = (courseId, lessonId) =>
  api.post(`/api/courses/${courseId}/complete-lesson/${lessonId}`).then(r => r.data)

// Quiz attempts (submission history + reattempt)
export const submitQuizAttempt = (courseId, quizId, answers) =>
  api.post(`/api/courses/${courseId}/quizzes/${quizId}/submit`, { answers }).then(r => r.data)

export const getQuizAttempts = (courseId, quizId) =>
  api.get(`/api/courses/${courseId}/quizzes/${quizId}/attempts`).then(r => r.data)

// Coding question submission (server executes and verifies output)
export const submitQuestionAttempt = (courseId, questionId, code, language) =>
  api.post(`/api/courses/${courseId}/questions/${questionId}/submit`, { code, language }).then(r => r.data)

// Live cumulative progress
export const getCourseProgress = (courseId) =>
  api.get(`/api/courses/${courseId}/progress`).then(r => r.data)

// Saved Visualizations
export const getSavedVisualizations = () =>
  api.get('/api/courses/visualizations/saved').then(r => r.data)

export const saveVisualization = (data) =>
  api.post('/api/courses/visualizations/save', data).then(r => r.data)

export const renameVisualization = (vizId, title) =>
  api.put(`/api/courses/visualizations/${vizId}/rename`, null, { params: { title } }).then(r => r.data)

export const deleteVisualization = (vizId) =>
  api.delete(`/api/courses/visualizations/${vizId}`).then(r => r.data)

// Assignments API
export const getAssignments = (courseId) =>
  api.get(`/api/assignments/course/${courseId}`).then(r => r.data)

export const createAssignment = (data) =>
  api.post('/api/assignments/', data).then(r => r.data)

export const submitAssignment = (data) =>
  api.post('/api/assignments/submit', data).then(r => r.data)

export default api
