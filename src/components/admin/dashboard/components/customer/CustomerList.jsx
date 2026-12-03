
import { useState } from 'react'
import Select from '../../../../common/Select'

const initialCustomers = [
  {
    id: 'CUST-10021',
    name: 'Ananya Sharma',
    mobile: '98******10',
    email: 'an***@gmail.com',
    store: 'Jaipur - MI Road',
    updated: '2 Oct 2026, 7:40 pm',
  },
  {
    id: 'CUST-10022',
    name: 'Rohit Mehta',
    mobile: '91******80',
    email: 'ro***@outlook.com',
    store: 'Ahmedabad - CG Road',
    updated: '3 Aug 2026, 4:30 pm',
  },
  {
    id: 'CUST-10023',
    name: 'Priya Nair',
    mobile: '99******55',
    email: 'pr***@yahoo.in',
    store: 'Jaipur - MI Road',
    updated: '15 Oct 2026, 3:00 pm',
  },
  {
    id: 'CUST-10024',
    name: 'Kavya Agarwal',
    mobile: '98******00',
    email: 'ka***@gmail.com',
    store: 'Jaipur - MI Road',
    updated: '1 Apr 2026, 2:30 pm',
  },
  {
    id: 'CUST-10025',
    name: 'Arjun Reddy',
    mobile: '98******23',
    email: 'ar***@yahoo.in',
    store: 'Ahmedabad - CG Road',
    updated: '6 May 2026, 3:43 pm',
  },
]

export default function CustomerList() {
  const [customers, setCustomers] = useState(initialCustomers)
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)

  const [formData, setFormData] = useState({
    name: '',
    mobile: '',
    email: '',
    store: '',
  })

  const [errors, setErrors] = useState({})

  const filteredCustomers = customers.filter((customer) =>
    [
      customer.name,
      customer.mobile,
      customer.email,
      customer.id,
    ].some((value) =>
      value.toLowerCase().includes(search.toLowerCase())
    )
  )

  const handleChange = (event) => {
    const { name, value } = event.target

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))

    setErrors((prev) => ({
      ...prev,
      [name]: '',
    }))
  }

  const validateForm = () => {
    const newErrors = {}

    if (!formData.name.trim()) {
      newErrors.name = 'Customer name is required'
    }

    if (!/^[0-9]{10}$/.test(formData.mobile)) {
      newErrors.mobile = 'Enter a valid 10-digit mobile number'
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Enter a valid email address'
    }

    if (!formData.store) {
      newErrors.store = 'Please select a store'
    }

    setErrors(newErrors)

    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (event) => {
    event.preventDefault()

    if (!validateForm()) return

    const newCustomer = {
      id: `CUST-${10021 + customers.length}`,
      name: formData.name.trim(),
      mobile: `${formData.mobile.slice(0, 2)}******${formData.mobile.slice(-2)}`,
      email: formData.email,
      store: formData.store,
      updated: new Date().toLocaleString('en-IN'),
    }

    setCustomers((prev) => [newCustomer, ...prev])

    setFormData({
      name: '',
      mobile: '',
      email: '',
      store: '',
    })

    setErrors({})
    setShowModal(false)
  }

  const closeModal = () => {
    setShowModal(false)
    setErrors({})
    setFormData({
      name: '',
      mobile: '',
      email: '',
      store: '',
    })
  }

  return (
    <div className="space-y-5">

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Customers</h2>

        <button
          type="button"
          className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:bg-primary-deep"
          onClick={() => setShowModal(true)}
        >
          <span>＋</span> New customer
        </button>
      </div>

      {/* SRS References */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="font-semibold">SRS v0.3 references:</span>
        <span className="rounded-full bg-secondary px-3 py-1 text-secondary-foreground">P2 Customer Creation</span>
        <span className="rounded-full bg-secondary px-3 py-1 text-secondary-foreground">CU-01 Search</span>
        <span className="rounded-full bg-secondary px-3 py-1 text-secondary-foreground">CU-02 Create at POS</span>
        <span className="rounded-full bg-secondary px-3 py-1 text-secondary-foreground">CU-03 Consent screen</span>
        <span className="rounded-full bg-secondary px-3 py-1 text-secondary-foreground">Appx A Attributes</span>
      </div>

      {/* Customer Table */}
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">

        <div className="flex items-center gap-3 border-b border-border px-4 py-3 text-muted-foreground">
          <span aria-hidden="true">⌕</span>
          <input
            type="text"
            placeholder="Search by mobile, email, name or customer ID"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-muted text-xs text-muted-foreground">
              <tr>
                <th>CUSTOMER</th>
                <th>MOBILE</th>
                <th>EMAIL</th>
                <th>STORE</th>
                <th>UPDATED</th>
              </tr>
            </thead>

            <tbody>
              {filteredCustomers.length > 0 ? (
                filteredCustomers.map((customer) => (
                  <tr className="border-t border-border" key={customer.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold">
                        {customer.name}
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {customer.id}
                      </div>
                    </td>

                    <td className="px-4 py-3">{customer.mobile}</td>
                    <td className="px-4 py-3">{customer.email}</td>
                    <td className="px-4 py-3">{customer.store}</td>
                    <td className="px-4 py-3 text-muted-foreground">{customer.updated}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="px-4 py-12 text-center text-muted-foreground">
                    No customers found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
          Showing {filteredCustomers.length} of {customers.length} customers
        </div>
      </div>

      {/* New Customer Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-card p-5 shadow-xl">

            <div className="mb-5 flex items-start justify-between gap-4 border-b border-border pb-4">
              <div>
                <h3 className="text-lg font-semibold">New Customer</h3>
                <p className="mt-1 text-sm text-muted-foreground">Add a new customer to your database.</p>
              </div>

              <button
                className="rounded-lg px-2 text-2xl leading-none text-muted-foreground hover:bg-muted"
                onClick={closeModal}
                type="button"
              >
                ×
              </button>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit} noValidate>

              <div className="grid gap-1.5 text-sm font-medium">
                <label>Customer Name *</label>
                <input
                  type="text"
                  name="name"
                  placeholder="Enter customer name"
                  value={formData.name}
                  onChange={handleChange}
                  autoFocus
                  className="rounded-lg border border-input px-3 py-2 outline-none focus:ring-2 focus:ring-ring"
                />
                {errors.name && (
                  <span className="text-xs text-red-600">{errors.name}</span>
                )}
              </div>

              <div className="grid gap-1.5 text-sm font-medium">
                <label>Mobile Number *</label>
                <input
                  type="tel"
                  name="mobile"
                  placeholder="Enter 10 digit mobile number"
                  value={formData.mobile}
                  onChange={handleChange}
                  maxLength={10}
                  className="rounded-lg border border-input px-3 py-2 outline-none focus:ring-2 focus:ring-ring"
                />
                {errors.mobile && (
                  <span className="text-xs text-red-600">{errors.mobile}</span>
                )}
              </div>

              <div className="grid gap-1.5 text-sm font-medium">
                <label>Email Address *</label>
                <input
                  type="email"
                  name="email"
                  placeholder="Enter email address"
                  value={formData.email}
                  onChange={handleChange}
                  className="rounded-lg border border-input px-3 py-2 outline-none focus:ring-2 focus:ring-ring"
                />
                {errors.email && (
                  <span className="text-xs text-red-600">{errors.email}</span>
                )}
              </div>

              <div className="grid gap-1.5 text-sm font-medium">
                <label htmlFor="store">Store *</label>
                <Select
                  id="store"
                  name="store"
                  value={formData.store}
                  onChange={(value) => handleChange({
                    target: { name: 'store', value },
                  })}
                  options={['Jaipur - MI Road', 'Ahmedabad - CG Road']}
                  placeholder="Select Store"
                  invalid={Boolean(errors.store)}
                  className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                />
                {errors.store && (
                  <span className="text-xs text-red-600">{errors.store}</span>
                )}
              </div>

              <div className="flex justify-end gap-3 border-t border-border pt-4">
                <button
                  type="button"
                  className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
                  onClick={closeModal}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Create Customer
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  )
}
