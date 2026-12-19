import mongoose from 'mongoose';

export const PRODUCT_CATEGORIES = [
  'Electronics',
  'Laptops & Computers',
  'Phones & Tablets',
  'Audio & Cameras',
  'Gaming',
  'Furniture & Home',
  'Fashion & Accessories',
  'Books & Media',
  'Sports & Outdoors',
  'Vehicles & Mobility',
  'Musical Instruments',
  'Collectibles & Other',
];

export const PRODUCT_CONDITIONS = ['NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'FOR_PARTS'];
export const PRODUCT_STATUSES = ['AVAILABLE', 'RESERVED', 'EXCHANGED', 'ARCHIVED'];

const productImageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Product title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      required: [true, 'Product description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [3000, 'Description cannot exceed 3000 characters'],
    },
    category: {
      type: String,
      enum: PRODUCT_CATEGORIES,
      required: [true, 'Category is required'],
      index: true,
    },
    condition: {
      type: String,
      enum: PRODUCT_CONDITIONS,
      required: [true, 'Condition is required'],
      index: true,
    },
    estimatedValue: {
      type: Number,
      default: null,
      min: [0, 'Estimated value cannot be negative'],
    },
    images: {
      type: [productImageSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0 && arr.length <= 8,
        message: 'Provide between 1 and 8 product images',
      },
    },
    location: {
      type: String,
      default: '',
      trim: true,
      maxlength: [100, 'Location cannot exceed 100 characters'],
    },
    preferredSwapFor: {
      type: String,
      default: '',
      trim: true,
      maxlength: [250, 'Preferred exchange note cannot exceed 250 characters'],
    },
    status: {
      type: String,
      enum: PRODUCT_STATUSES,
      default: 'AVAILABLE',
      index: true,
    },
    reservedByExchange: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exchange',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

productSchema.index({
  title: 'text',
  description: 'text',
  category: 'text',
  preferredSwapFor: 'text',
  location: 'text',
});

productSchema.index({ status: 1, createdAt: -1 });

const Product = mongoose.model('Product', productSchema);
export default Product;
