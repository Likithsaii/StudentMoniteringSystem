import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import StudentFormModal from '../components/students/StudentFormModal'
import Table, { type Column } from '../components/ui/Table'
import { useAuth } from '../hooks/useAuth'
import { useDebounce } from '../hooks/useDebounce'
import { useFetch } from '../hooks/useFetch'
import type { Student, StudentFilters, User } from '../types'
import { buildQuery } from '../utils/query'
import { refObject } from '../utils/refs'
import '../styles/pages.css'
import { useToast } from '../context/ToastContext'

const PAGE_SIZE = 10

const columns: Column<Student>[] = [
  { key: 'rollNumber', header: 'Roll no.' },
  { key: 'name', header: 'Name', render: (s) => refObject<User>(s.userId)?.name ?? '—' },
  { key: 'class', header: 'Class' },
  { key: 'section', header: 'Section' },
  { key: 'email', header: 'Email', secondary: true, render: (s) => refObject<User>(s.userId)?.email ?? '—' },
]

const StudentsPage = () => {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [searchInput, setSearchInput] = useState('')
  const search = useDebounce(searchInput.trim(), 300)
  const [cls, setCls] = useState('')
  const [section, setSection] = useState('')
  const [page, setPage] = useState(1)
  // Admins can list deactivated students, e.g. to open one and reactivate it
  const [showInactive, setShowInactive] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const { notify } = useToast()

  const filters = useFetch<StudentFilters>('/students/filters')
  const list = useFetch<Student[]>(
    `/students${buildQuery({ page, limit: PAGE_SIZE, search, class: cls, section, isActive: showInactive ? 'false' : '' })}`
  )

  // Any change to what is being searched or filtered goes back to the first page
  const onSearch = (value: string) => {
    setSearchInput(value)
    setPage(1)
  }
  const onClass = (value: string) => {
    setCls(value)
    setPage(1)
  }
  const onSection = (value: string) => {
    setSection(value)
    setPage(1)
  }
  const hasFilters = Boolean(searchInput || cls || section)
  const clearFilters = () => {
    setSearchInput('')
    setCls('')
    setSection('')
    setPage(1)
  }

  const onCreated = (name: string) => {
    setModalOpen(false)
    notify(`${name} was added.`)
    list.refetch()
    filters.refetch()
  }

  return (
    <div className="page">
      <header className="page__header">
        <h1 className="page__title">Students</h1>
        {user?.role === 'admin' && (
          <button type="button" className="btn-primary" onClick={() => setModalOpen(true)}>
            Add student
          </button>
        )}
      </header>

      <div className="toolbar">
        <div className="toolbar__search">
          <label htmlFor="student-search" className="visually-hidden">
            Search by name or roll number
          </label>
          <input
            id="student-search"
            type="search"
            placeholder="Search by name or roll number"
            value={searchInput}
            onChange={(e) => onSearch(e.target.value)}
          />
        </div>

        <div className="toolbar__filter">
          <label htmlFor="filter-class">Class</label>
          <select id="filter-class" value={cls} onChange={(e) => onClass(e.target.value)}>
            <option value="">All classes</option>
            {filters.data?.classes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="toolbar__filter">
          <label htmlFor="filter-section">Section</label>
          <select id="filter-section" value={section} onChange={(e) => onSection(e.target.value)}>
            <option value="">All sections</option>
            {filters.data?.sections.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {user?.role === 'admin' && (
          <label className="toolbar__check">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => {
                setShowInactive(e.target.checked)
                setPage(1)
              }}
            />
            Show deactivated only
          </label>
        )}

        {hasFilters && (
          <button type="button" className="btn-secondary" onClick={clearFilters}>
            Clear
          </button>
        )}
      </div>

      {list.error && (
        <div className="banner banner--error" role="alert">
          {list.error}{' '}
          <button type="button" className="link-button" onClick={list.refetch}>
            Try again
          </button>
        </div>
      )}

      <Table
        caption="Students"
        columns={columns}
        rows={list.data ?? []}
        getRowKey={(s) => s._id}
        loading={list.loading && !list.data}
        emptyMessage={
          showInactive ? 'No deactivated students' : hasFilters ? 'No students match your search' : 'No students yet'
        }
        pagination={list.pagination}
        onPageChange={setPage}
        onRowClick={(s) => navigate(`/students/${s._id}`)}
      />

      <StudentFormModal open={modalOpen} onClose={() => setModalOpen(false)} onCreated={onCreated} />
    </div>
  )
}

export default StudentsPage
