-- A room can serve as a classroom, a computer lab or both. A batch can be offline (in a room), online or hybrid (some classes in a room, some online).
ALTER TABLE rooms DROP CONSTRAINT IF EXISTS room_kind_check;
ALTER TABLE rooms ADD CONSTRAINT room_kind_check CHECK(kind IN ('classroom','lab','both'));
ALTER TABLE batches DROP CONSTRAINT IF EXISTS batch_mode_check;
ALTER TABLE batches ADD CONSTRAINT batch_mode_check CHECK(mode IN ('online','offline','hybrid'));
