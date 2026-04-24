const Listing = require("../models/listing");
const { listingSchema } = require("../schema.js");
const axios = require("axios");


module.exports.index = async (req, res) => {
    let { category, search } = req.query;

    let query = {};

    if (category) {
        query.category = category;
    }

   if (search) {
    query.$or = [
        { title: { $regex: search, $options: "i" } },
        { location: { $regex: search, $options: "i" } },
        { country: { $regex: search, $options: "i" } }
    ];
}

    let allListings = await Listing.find(query);

    res.render("listings/index.ejs", { allListings });
};


module.exports.renderNewForm = (req,res)=>{
    res.render("listings/new.ejs");
};

module.exports.showListing = async(req,res)=>{
   let {id} = req.params;
   const listing = await Listing.findById(id)
   .populate({ path: "reviews", populate:{path:"author",}})
   .populate("owner");
   if(!listing){
    req.flash("error","Listing  you requested for does not exist!");
    res.redirect("/listings");
   }
   console.log(listing);
   res.render("listings/show.ejs",{listing});
};

    module.exports.createListing = async (req, res, next) => {
    try {
        let url = req.file.path;
        let filename = req.file.filename;

        const newListing = new Listing(req.body.listing);
        newListing.owner = req.user._id;
        newListing.image = { url, filename };

        // 🌍 Geocoding
        let location = req.body.listing.location;

        let response = await axios.get(
            `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(location)}&format=json`,
            {
                headers: {
                    "User-Agent": "wanderlust-app"
                }
            }
        );

        if (response.data.length > 0) {
            newListing.lat = parseFloat(response.data[0].lat);
            newListing.lng = parseFloat(response.data[0].lon);
        }

        await newListing.save();

        req.flash("success", "New Listing Created!");
        res.redirect("/listings");

    } catch (err) {
        console.log(err);
        req.flash("error", "Something went wrong");
        res.redirect("/listings/new");
    }
};


    module.exports.renderEditForm = async(req,res) =>{
        let{id} = req.params;
        const listing = await Listing.findById(id);
        if(!listing){
            req.flash("error","Listing you requested for does not exist!");
            res.redirect("/listings");
        }

         let originalImageUrl = listing.image.url;
         originalImageUrl = originalImageUrl.replace("/upload/h_300,w_250");

       res.render("listings/edit.ejs", { listing, originalImageUrl });
    };

    module.exports.updateListing = async(req,res) =>{
         let{id} = req.params;
   let listing =  await Listing.findByIdAndUpdate(id,{...req.body.listing});

   if( typeof req.file !== "undefined"){
    let url = req.file.path;
    let filename = req.file.filename;
    listing.image = {url,filename};
    await listing.save();
   }
   

  req.flash("success","Listing updated!")
   res.redirect(`/listings/${id}`);
    };

    module.exports.destroyListing =async(req,res)=>{
    let{id} = req.params;
    let deletedListing = await Listing.findByIdAndDelete(id);
    console.log(deletedListing);
    req.flash("success","Listing Deleted!")
    res.redirect("/listings");
};