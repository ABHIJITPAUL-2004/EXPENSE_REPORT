export const transactionCategories = [
  'Food & Dining',
  'Transportation',
  'Housing',
  'Utilities',
  'Healthcare',
  'Shopping',
  'Entertainment',
  'Education',
  'Salary',
  'Freelance',
  'Investment',
  'Gifts',
  'Other',
];

export const expenseCategories = transactionCategories.filter(
  (category) => !['Salary', 'Freelance', 'Investment'].includes(category),
);
