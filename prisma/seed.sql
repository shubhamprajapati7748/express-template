
INSERT INTO employees (
    email,
    password_hash,
    is_active,
    is_available,
    created_at,
    updated_at
)
VALUES (
    'admin@edplus.study',
    '$2b$12$EqmDXyKraZ/tM5gObPZXJ.un1BE4IGVZSYybsd3VR/h65JqgAgeD6',
    true,
    true,
    NOW(),
    NOW()
)
ON CONFLICT (email) DO NOTHING;

INSERT INTO employee_info (
    employee_id,
    mobile_number,
    first_name,
    date_of_joining
)
SELECT
    e.id,
    '1000000000001',
    'Admin',
    CURRENT_DATE
FROM employees e
WHERE e.email = 'admin@edplus.study'
ON CONFLICT (employee_id) DO NOTHING;