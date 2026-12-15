export const expenseCategories = [
  'Food & Dining',
  'Transportation',
  'Housing',
  'Utilities',
  'Healthcare',
  'Shopping',
  'Entertainment',
  'Education',
  'Gifts',
  'Other',
];

export const incomeCategories = [
  'Salary',
  'Freelance',
  'Investment',
  'Gifts',
  'Other',
];

export const transactionCategories = [...new Set([...expenseCategories, ...incomeCategories])];
