class AppError extends Error {
  constructor(message, statusCode = 500, champs) {
    super(message);
    this.statusCode = statusCode;
    this.champs = champs; // mission 3 : détail des valeurs refusées
  }
}

module.exports = AppError;