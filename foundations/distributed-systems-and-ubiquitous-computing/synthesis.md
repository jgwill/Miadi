# Synthesis

Keep person, account, session, and transport distinct. Each worker retains its session state. Register a stable account identity on the wheel, authorize each operation through the cockpit, and reach the worker through authenticated SSH. Termux needs a stable logical device identity because Android's runtime hostname and application UID are device-local.
