CREATE TABLE IF NOT EXISTS items (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    photo_name TEXT,
    photo_mime TEXT,

    CHECK (length(trim(name)) > 0),
    CHECK (length(description) <= 2000),
    CHECK (photo_mime IN ('image/jpeg', 'image/png')),
    CHECK ((photo_name IS NULL) = (photo_mime IS NULL))
);