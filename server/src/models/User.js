import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      unique: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, value) {
        delete value.passwordHash;
        delete value.__v;
        value.id = value._id.toString();
        delete value._id;
        return value;
      },
    },
  },
);

const User = mongoose.model('User', userSchema);

export default User;
