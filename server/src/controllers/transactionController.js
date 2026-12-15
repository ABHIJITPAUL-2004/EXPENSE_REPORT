import Transaction, { isCategoryValidForType } from '../models/Transaction.js';
import { HttpError } from '../utils/httpError.js';

function serializeTransaction(transaction) {
  const value = transaction.toObject ? transaction.toObject() : transaction;
  return {
    id: value._id.toString(),
    type: value.type,
    amountMinor: value.amountMinor,
    category: value.category,
    date: value.date.toISOString().slice(0, 10),
    description: value.description,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
}

function transactionDate(date) {
  return date ? new Date(`${date}T00:00:00.000Z`) : undefined;
}

function validateTransactionId(id) {
  if (!/^[a-f\d]{24}$/i.test(id)) {
    throw new HttpError(404, 'TRANSACTION_NOT_FOUND', 'Transaction not found.');
  }
}

export async function listTransactions(request, response) {
  const { type, category, fromDate, toDate } = request.validatedQuery;
  const filter = { userId: request.auth.userId };

  if (type) filter.type = type;
  if (category) filter.category = category;
  if (fromDate || toDate) {
    filter.date = {};
    if (fromDate) filter.date.$gte = transactionDate(fromDate);
    if (toDate) filter.date.$lt = new Date(transactionDate(toDate).getTime() + 86400000);
  }

  const transactions = await Transaction.find(filter).sort({ date: -1, createdAt: -1 }).lean();
  return response.status(200).json({ transactions: transactions.map(serializeTransaction) });
}

export async function createTransaction(request, response) {
  const transaction = await Transaction.create({
    ...request.validatedBody,
    date: transactionDate(request.validatedBody.date),
    userId: request.auth.userId,
  });

  return response.status(201).json({ transaction: serializeTransaction(transaction) });
}

export async function updateTransaction(request, response) {
  validateTransactionId(request.params.transactionId);
  const update = { ...request.validatedBody };
  if (update.date) update.date = transactionDate(update.date);

  if (request.validatedBody.type || request.validatedBody.category) {
    const current = await Transaction.findOne({
      _id: request.params.transactionId,
      userId: request.auth.userId,
    }).lean();
    if (!current) throw new HttpError(404, 'TRANSACTION_NOT_FOUND', 'Transaction not found.');

    const type = request.validatedBody.type || current.type;
    const category = request.validatedBody.category || current.category;
    if (!isCategoryValidForType(type, category)) {
      throw new HttpError(400, 'INVALID_CATEGORY_FOR_TYPE', `Choose a category available for ${type}.`);
    }
  }

  const transaction = await Transaction.findOneAndUpdate(
    { _id: request.params.transactionId, userId: request.auth.userId },
    { $set: update },
    { new: true, runValidators: true },
  );

  if (!transaction) {
    throw new HttpError(404, 'TRANSACTION_NOT_FOUND', 'Transaction not found.');
  }

  return response.status(200).json({ transaction: serializeTransaction(transaction) });
}

export async function deleteTransaction(request, response) {
  validateTransactionId(request.params.transactionId);
  const transaction = await Transaction.findOneAndDelete({
    _id: request.params.transactionId,
    userId: request.auth.userId,
  });

  if (!transaction) {
    throw new HttpError(404, 'TRANSACTION_NOT_FOUND', 'Transaction not found.');
  }

  return response.status(204).end();
}
