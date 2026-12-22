export function createSocketAuth({ verifyToken, Admin, User }) {
  return async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== "string" || !token) {
      return next(new Error("Authentication required"));
    }

    try {
      const decoded = verifyToken(token);
      if (decoded.isAdmin === true) {
        const admin = await Admin.findById(decoded.id).select("name username tokenVersion");
        if (!admin || (decoded.tokenVersion || 0) !== (admin.tokenVersion || 0)) {
          return next(new Error("Administrator session has expired"));
        }
        socket.data.isAdmin = true;
        socket.data.adminId = String(admin._id);
        socket.data.adminName = admin.name || admin.username;
        return next();
      }

      const user = await User.findById(decoded.id).select("_id");
      if (!user) return next(new Error("User account not found"));
      socket.data.isAdmin = false;
      socket.data.userId = String(user._id);
      return next();
    } catch {
      return next(new Error("Invalid session"));
    }
  };
}
