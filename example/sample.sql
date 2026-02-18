CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255)
);

-- llnt add unique constraint on email
CREATE INDEX idx_users_email ON users(email);

--- this is yaml-style separator, should be ignored
---llnt this should NOT be picked up
SELECT * FROM users;
